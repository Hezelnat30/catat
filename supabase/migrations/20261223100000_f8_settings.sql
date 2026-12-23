-- F8.1 · Pengaturan inti.
--
-- 1. ensure_cycle_for: siklus yang sedang jalan dipakai apa adanya, dan siklus baru selalu
--    nyambung dari siklus terakhir. Tanpa ini, ganti tanggal gajian di tengah siklus bikin
--    siklus baru mundur ke belakang dan menimpa siklus berjalan.
-- 2. update_payday_settings: ubah tanggal gajian/aturan weekend/rekening gaji dari Pengaturan.
--    Awal siklus berjalan nggak berubah; akhirnya pindah ke gajian berikutnya menurut aturan baru.
-- 3. add_wallet, rename_wallet: tambah rekening (bank dari master data, atau tabungan) dan
--    ganti nama tabungan. Nama rekening bank selalu = banks.name.
-- 4. reorder_categories, update_category_settings: urutan pos, rekening default, tanggal jatuh tempo.
--
-- Semua RPC security invoker (kena RLS) dengan user dari auth.uid(), kecuali ensure_cycle_for
-- yang memang security definer dan cuma bisa dipanggil service_role / ensure_current_cycle.

-- ─────────────────────────────────────────────────────────────
-- 1. ensure_cycle_for
-- ─────────────────────────────────────────────────────────────

create or replace function public.ensure_cycle_for(p_user_id uuid)
returns public.cycles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := public.jkt_date(now());
  v_month date := date_trunc('month', v_today)::date;
  v_day smallint;
  v_start_month date;
  v_start date;
  v_end date;
  v_nominal date;
  v_cycle public.cycles;
  v_prev public.cycles;
  v_latest public.cycles;
  v_i int;
begin
  select payday_day into v_day from public.profiles where user_id = p_user_id;
  if v_day is null then
    return null; -- setup gajian belum diisi
  end if;

  -- Siklus yang mencakup hari ini dipakai apa adanya. Akhirnya bisa sudah digeser
  -- set_next_payday / update_payday_settings, jadi jangan dihitung ulang dari aturan.
  select * into v_latest
  from public.cycles
  where user_id = p_user_id and starts_on <= v_today
  order by starts_on desc
  limit 1;
  if v_latest.id is not null and v_latest.ends_on > v_today then
    return v_latest;
  end if;

  if public.effective_payday(p_user_id, (v_month + interval '1 month')::date) <= v_today then
    v_start_month := (v_month + interval '1 month')::date;
  elsif public.effective_payday(p_user_id, v_month) <= v_today then
    v_start_month := v_month;
  else
    v_start_month := (v_month - interval '1 month')::date;
  end if;

  v_start := public.effective_payday(p_user_id, v_start_month);
  v_end := public.effective_payday(p_user_id, (v_start_month + interval '1 month')::date);
  v_nominal := public.compute_payday(v_day, 'tetap', v_start_month);

  -- Nyambung: siklus baru nggak boleh mulai sebelum siklus terakhir selesai.
  if v_latest.id is not null and v_start < v_latest.ends_on then
    v_start := v_latest.ends_on;
  end if;

  v_i := 2;
  while v_end <= v_start and v_i <= 3 loop
    v_end := public.effective_payday(p_user_id, (v_start_month + make_interval(months => v_i))::date);
    v_i := v_i + 1;
  end loop;
  if v_end <= v_start then
    raise exception 'Siklus nggak valid';
  end if;

  insert into public.cycles (user_id, starts_on, ends_on, nominal_payday, is_early)
  values (p_user_id, v_start, v_end, v_nominal, v_start < v_nominal)
  on conflict (user_id, starts_on) do nothing
  returning * into v_cycle;

  if v_cycle.id is null then
    select * into v_cycle from public.cycles where user_id = p_user_id and starts_on = v_start;
    return v_cycle;
  end if;

  select * into v_prev
  from public.cycles
  where user_id = p_user_id and starts_on < v_start
  order by starts_on desc
  limit 1;

  if found then
    update public.cycles set ends_on = v_start where id = v_prev.id;

    insert into public.budgets (user_id, cycle_id, category_id, amount)
    select p_user_id, v_cycle.id, b.category_id, b.amount
    from public.budgets b
    join public.categories c on c.id = b.category_id
    where b.cycle_id = v_prev.id and c.archived_at is null
    on conflict (cycle_id, category_id) do nothing;
  end if;

  -- Rencana dari "Atur anggaran" menang atas salinan siklus lalu, lalu dikosongkan.
  insert into public.budgets (user_id, cycle_id, category_id, amount)
  select p_user_id, v_cycle.id, nb.category_id, nb.amount
  from public.next_budgets nb
  join public.categories c on c.id = nb.category_id
  where nb.user_id = p_user_id and c.archived_at is null
  on conflict (cycle_id, category_id) do update set amount = excluded.amount;

  delete from public.next_budgets where user_id = p_user_id;

  return v_cycle;
end
$$;

revoke execute on function public.ensure_cycle_for(uuid) from public, anon, authenticated;
grant execute on function public.ensure_cycle_for(uuid) to service_role;

-- ─────────────────────────────────────────────────────────────
-- 2. update_payday_settings
-- ─────────────────────────────────────────────────────────────

-- Return: akhir siklus berjalan yang baru (null kalau nggak ada siklus berjalan).
create function public.update_payday_settings(p_day smallint, p_rule text, p_salary_wallet_id uuid)
returns date
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.jkt_date(now());
  v_month date := date_trunc('month', v_today)::date;
  v_old public.profiles;
  v_cycle public.cycles;
  v_end date;
  v_i int := 0;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if p_day is null or p_day not between 1 and 31 then
    raise exception 'Tanggal gajian nggak valid';
  end if;
  if p_rule is null or p_rule not in ('maju', 'mundur', 'tetap') then
    raise exception 'Aturan weekend nggak valid';
  end if;
  if not exists (
    select 1 from public.wallets
    where id = p_salary_wallet_id and user_id = v_uid and archived_at is null and kind = 'regular'
  ) then
    raise exception 'Rekening gaji nggak valid';
  end if;

  select * into v_old from public.profiles where user_id = v_uid for update;
  if v_old.user_id is null then
    raise exception 'Profil nggak ketemu';
  end if;

  select * into v_cycle
  from public.cycles
  where user_id = v_uid and starts_on <= v_today
  order by starts_on desc
  limit 1
  for update;

  update public.profiles
  set payday_day = p_day,
      payday_weekend_rule = p_rule,
      salary_wallet_id = p_salary_wallet_id
  where user_id = v_uid;

  update public.wallets
  set is_salary_account = (id = p_salary_wallet_id)
  where user_id = v_uid;

  if v_cycle.id is null or v_cycle.ends_on <= v_today then
    return null;
  end if;
  if v_old.payday_day = p_day and v_old.payday_weekend_rule = p_rule then
    return v_cycle.ends_on;
  end if;

  -- Gajian berikutnya menurut aturan baru (override bulan itu tetap menang, lewat effective_payday).
  -- Selalu setelah hari ini (sama seperti preview di UI), jadi siklus berjalan nggak pernah kosong.
  loop
    v_end := public.effective_payday(v_uid, (v_month + make_interval(months => v_i))::date);
    exit when v_end > v_today;
    v_i := v_i + 1;
    if v_i > 3 then
      raise exception 'Tanggal gajian nggak valid';
    end if;
  end loop;

  update public.cycles set ends_on = v_end where id = v_cycle.id;
  return v_end;
end
$$;

revoke execute on function public.update_payday_settings(smallint, text, uuid) from public, anon;
grant execute on function public.update_payday_settings(smallint, text, uuid) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────
-- 3. Rekening
-- ─────────────────────────────────────────────────────────────

-- p_bank_code diisi = rekening bank (nama dari banks), null = tabungan dengan p_name.
create function public.add_wallet(p_bank_code text, p_name text, p_opening_balance bigint)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_bank public.banks;
  v_name text;
  v_sort smallint;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if p_opening_balance is null or p_opening_balance < 0 then
    raise exception 'Saldo nggak valid';
  end if;

  -- Kunci per user: dua tambah rekening bersamaan nggak lolos cek dobel.
  perform 1 from public.profiles where user_id = v_uid for update;

  if (select count(*) from public.wallets where user_id = v_uid and archived_at is null) >= 20 then
    raise exception 'Rekening udah kebanyakan (maks 20)';
  end if;

  select coalesce(max(sort) + 1, 0) into v_sort
  from public.wallets
  where user_id = v_uid and archived_at is null;

  if p_bank_code is not null then
    select * into v_bank from public.banks where code = p_bank_code and is_active;
    if v_bank.code is null then
      raise exception 'Bank nggak dikenal';
    end if;
    if exists (
      select 1 from public.wallets
      where user_id = v_uid and archived_at is null and kind = 'regular' and bank_code = v_bank.code
    ) then
      raise exception 'Rekening % udah ada', v_bank.name;
    end if;

    insert into public.wallets (user_id, name, bank_code, opening_balance, sort, kind)
    values (v_uid, v_bank.name, v_bank.code, p_opening_balance, v_sort, 'regular')
    returning id into v_id;
  else
    v_name := btrim(coalesce(p_name, ''));
    if v_name = '' or length(v_name) > 40 then
      raise exception 'Nama tabungan nggak valid';
    end if;
    if exists (
      select 1 from public.wallets
      where user_id = v_uid and archived_at is null and kind = 'savings' and lower(name) = lower(v_name)
    ) then
      raise exception 'Tabungan "%" udah ada', v_name;
    end if;

    insert into public.wallets (user_id, name, opening_balance, sort, kind)
    values (v_uid, v_name, p_opening_balance, v_sort, 'savings')
    returning id into v_id;
  end if;

  return v_id;
end
$$;

-- Cuma rekening tabungan: nama rekening bank selalu ikut master data.
create function public.rename_wallet(p_wallet_id uuid, p_name text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_kind text;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if v_name = '' or length(v_name) > 40 then
    raise exception 'Nama tabungan nggak valid';
  end if;

  select kind into v_kind
  from public.wallets
  where id = p_wallet_id and user_id = v_uid and archived_at is null
  for update;
  if v_kind is null then
    raise exception 'Rekening nggak ketemu';
  end if;
  if v_kind <> 'savings' then
    raise exception 'Nama rekening bank nggak bisa diubah';
  end if;
  if exists (
    select 1 from public.wallets
    where user_id = v_uid and archived_at is null and kind = 'savings'
      and lower(name) = lower(v_name) and id <> p_wallet_id
  ) then
    raise exception 'Tabungan "%" udah ada', v_name;
  end if;

  update public.wallets set name = v_name where id = p_wallet_id;
end
$$;

revoke execute on function public.add_wallet(text, text, bigint) from public, anon;
revoke execute on function public.rename_wallet(uuid, text) from public, anon;
grant execute on function public.add_wallet(text, text, bigint) to authenticated, service_role;
grant execute on function public.rename_wallet(uuid, text) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────
-- 4. Pos
-- ─────────────────────────────────────────────────────────────

-- p_ids = semua pos aktif milik user dalam urutan baru. Daftar yang beda (pos ditambah/dihapus
-- di tab lain) ditolak supaya urutan nggak setengah jadi.
create function public.reorder_categories(p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_count int := coalesce(cardinality(p_ids), 0);
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  perform 1 from public.categories where user_id = v_uid and archived_at is null for update;

  if v_count = 0
    or v_count <> (select count(distinct id) from unnest(p_ids) as t(id))
    or v_count <> (
      select count(*) from public.categories
      where user_id = v_uid and archived_at is null and id = any (p_ids)
    )
    or v_count <> (select count(*) from public.categories where user_id = v_uid and archived_at is null)
  then
    raise exception 'Daftar pos berubah, muat ulang dulu';
  end if;

  update public.categories c
  set sort = (o.ord - 1)::smallint
  from unnest(p_ids) with ordinality as o(id, ord)
  where c.id = o.id and c.user_id = v_uid;
end
$$;

-- Rekening default (null = nggak ada) + tanggal jatuh tempo (cuma pos Utama).
create function public.update_category_settings(p_category_id uuid, p_default_wallet_id uuid, p_due_day smallint)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_kind text;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  select kind into v_kind
  from public.categories
  where id = p_category_id and user_id = v_uid and archived_at is null
  for update;
  if v_kind is null then
    raise exception 'Pos nggak ketemu';
  end if;

  if p_default_wallet_id is not null and not exists (
    select 1 from public.wallets where id = p_default_wallet_id and user_id = v_uid and archived_at is null
  ) then
    raise exception 'Rekening nggak ketemu';
  end if;
  if p_due_day is not null and (v_kind <> 'fixed' or p_due_day not between 1 and 31) then
    raise exception 'Tanggal jatuh tempo nggak valid';
  end if;

  update public.categories
  set default_wallet_id = p_default_wallet_id,
      due_day = p_due_day
  where id = p_category_id;
end
$$;

revoke execute on function public.reorder_categories(uuid[]) from public, anon;
revoke execute on function public.update_category_settings(uuid, uuid, smallint) from public, anon;
grant execute on function public.reorder_categories(uuid[]) to authenticated, service_role;
grant execute on function public.update_category_settings(uuid, uuid, smallint) to authenticated, service_role;
