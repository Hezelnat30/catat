-- F4 · Setup flow + siklus (PRD bagian 3.2, 3.3, 6.1, 6.2, 13 F4)
--
-- Semua fungsi baru di-revoke dari public/anon lalu di-grant eksplisit.
-- Logika tanggal gajian ada di compute_payday (murni, bisa dicek dengan select biasa);
-- cerminnya di src/lib/cycle.ts untuk preview di UI.

-- ─────────────────────────────────────────────────────────────
-- 1. Tanggal gajian
-- ─────────────────────────────────────────────────────────────

-- Tanggal gajian untuk satu bulan dari aturan, tanpa override.
-- Tanggal > jumlah hari di bulan itu → hari terakhir. Sabtu/Minggu: maju ke Jumat,
-- mundur ke Senin, atau tetap. Libur nasional nggak dideteksi (pakai payday_overrides).
create function public.compute_payday(p_day smallint, p_rule text, p_month date)
returns date
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v_first date := date_trunc('month', p_month)::date;
  v_last int := extract(day from (date_trunc('month', p_month) + interval '1 month - 1 day'))::int;
  v_date date;
  v_dow int;
begin
  if p_day is null then
    return null;
  end if;
  v_date := v_first + (least(p_day, v_last) - 1);
  v_dow := extract(isodow from v_date)::int; -- 6 = Sabtu, 7 = Minggu
  if v_dow >= 6 then
    if p_rule = 'maju' then
      v_date := v_date - (v_dow - 5);
    elsif p_rule = 'mundur' then
      v_date := v_date + (8 - v_dow);
    end if;
  end if;
  return v_date;
end
$$;

-- Tanggal gajian efektif (bagian 6.1): override bulan itu kalau ada, kalau nggak aturan profil.
-- security invoker: kena RLS, jadi user cuma bisa membaca miliknya sendiri.
create function public.effective_payday(p_user_id uuid, p_month date)
returns date
language plpgsql
stable
set search_path = ''
as $$
declare
  v_override date;
  v_day smallint;
  v_rule text;
begin
  select pay_date into v_override
  from public.payday_overrides
  where user_id = p_user_id and month = date_trunc('month', p_month)::date;
  if found then
    return v_override;
  end if;

  select payday_day, payday_weekend_rule into v_day, v_rule
  from public.profiles
  where user_id = p_user_id;
  return public.compute_payday(v_day, v_rule, p_month);
end
$$;

-- ─────────────────────────────────────────────────────────────
-- 2. Siklus
-- ─────────────────────────────────────────────────────────────

-- Siklus yang memuat hari ini (tanggal Jakarta). security definer karena dipanggil cron
-- (service role, auth.uid() null) dengan user_id eksplisit. Execute HANYA service_role;
-- user memicunya lewat ensure_current_cycle(). Logika siklus cuma ada di sini.
create function public.ensure_cycle_for(p_user_id uuid)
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
begin
  select payday_day into v_day from public.profiles where user_id = p_user_id;
  if v_day is null then
    return null; -- setup gajian belum diisi
  end if;

  -- Bulan gajian terakhir yang ≤ hari ini. Bulan depan ikut dicek karena "maju" bisa
  -- menarik gajian tanggal 1 ke akhir bulan ini.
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

  insert into public.cycles (user_id, starts_on, ends_on, nominal_payday, is_early)
  values (p_user_id, v_start, v_end, v_nominal, v_start < v_nominal)
  on conflict (user_id, starts_on) do nothing
  returning * into v_cycle;

  if v_cycle.id is null then
    -- Sudah ada (dipanggil ulang / dua tab): jangan salin budget lagi.
    select * into v_cycle from public.cycles where user_id = p_user_id and starts_on = v_start;
    return v_cycle;
  end if;

  -- Insert benar-benar terjadi: tutup siklus sebelumnya + salin budget-nya.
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

  return v_cycle;
end
$$;

-- Wrapper untuk app: user hanya bisa memicu siklus miliknya sendiri.
create function public.ensure_current_cycle()
returns public.cycles
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Belum login';
  end if;
  return public.ensure_cycle_for(auth.uid());
end
$$;

-- ─────────────────────────────────────────────────────────────
-- 3. RPC setup (security invoker → kena RLS)
-- ─────────────────────────────────────────────────────────────

-- Langkah 1. p_wallets: [{ name, role, last4, opening_balance }]. Rekening dicocokkan
-- dari nama (tanpa beda huruf besar/kecil), jadi kembali ke langkah ini nggak bikin dobel.
create function public.setup_save_wallets(p_wallets jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_sort smallint := 0;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  for v_item in select * from jsonb_array_elements(p_wallets) loop
    select id into v_id
    from public.wallets
    where user_id = v_uid and lower(name) = lower(v_item ->> 'name') and archived_at is null;

    if v_id is null then
      insert into public.wallets (user_id, name, role, last4, opening_balance, sort)
      values (
        v_uid,
        v_item ->> 'name',
        nullif(v_item ->> 'role', ''),
        nullif(v_item ->> 'last4', ''),
        coalesce((v_item ->> 'opening_balance')::bigint, 0),
        v_sort
      );
    else
      update public.wallets
      set role = nullif(v_item ->> 'role', ''),
          last4 = nullif(v_item ->> 'last4', ''),
          opening_balance = coalesce((v_item ->> 'opening_balance')::bigint, 0),
          sort = v_sort
      where id = v_id;
    end if;
    v_sort := v_sort + 1;
  end loop;

  update public.profiles set setup_step = 'gajian' where user_id = v_uid;
end
$$;

-- Langkah 2. Gajian + rekening penerima (profiles + wallets.is_salary_account).
create function public.setup_save_payday(p_day smallint, p_rule text, p_salary_wallet_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  update public.profiles
  set payday_day = p_day,
      payday_weekend_rule = p_rule,
      salary_wallet_id = p_salary_wallet_id,
      setup_step = 'anggaran'
  where user_id = v_uid;

  update public.wallets
  set is_salary_account = (id = p_salary_wallet_id)
  where user_id = v_uid;
end
$$;

-- Langkah 3. Pos anggaran + siklus pertama + budget-nya, satu transaksi.
-- p_budgets: [{ name, kind, amount, wallet_id, is_system }]. Pos dicocokkan dari nama;
-- pos non-sistem yang nggak ada di daftar diarsip. Pos sistem Biaya admin selalu ada.
-- Siklus dibuat di sini (bukan di langkah terakhir) supaya isian budget nggak perlu
-- disimpan sementara di tempat lain; mulainya tetap gajian efektif terakhir ≤ hari ini.
create function public.create_first_cycle(p_budgets jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_sort smallint := 0;
  v_category_id uuid;
  v_is_system boolean;
  v_cycle public.cycles;
  v_kept uuid[] := '{}';
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  v_cycle := public.ensure_current_cycle();
  if v_cycle.id is null then
    raise exception 'Isi tanggal gajian dulu';
  end if;

  for v_item in select * from jsonb_array_elements(p_budgets) loop
    v_is_system := coalesce((v_item ->> 'is_system')::boolean, false);

    if v_is_system then
      select id into v_category_id from public.categories where user_id = v_uid and is_system;
    else
      select id into v_category_id
      from public.categories
      where user_id = v_uid and not is_system and lower(name) = lower(v_item ->> 'name');
    end if;

    if v_category_id is null then
      insert into public.categories (user_id, name, kind, default_wallet_id, is_system, sort)
      values (
        v_uid,
        v_item ->> 'name',
        v_item ->> 'kind',
        (v_item ->> 'wallet_id')::uuid,
        v_is_system,
        v_sort
      )
      returning id into v_category_id;
    else
      update public.categories
      set kind = v_item ->> 'kind',
          default_wallet_id = (v_item ->> 'wallet_id')::uuid,
          sort = v_sort,
          archived_at = null
      where id = v_category_id;
    end if;

    insert into public.budgets (user_id, cycle_id, category_id, amount)
    values (v_uid, v_cycle.id, v_category_id, coalesce((v_item ->> 'amount')::bigint, 0))
    on conflict (cycle_id, category_id) do update set amount = excluded.amount;

    v_kept := v_kept || v_category_id;
    v_sort := v_sort + 1;
  end loop;

  update public.categories
  set archived_at = now()
  where user_id = v_uid and not is_system and archived_at is null and id <> all (v_kept);

  delete from public.budgets
  where cycle_id = v_cycle.id and category_id <> all (v_kept);

  update public.profiles set setup_step = 'shortcut' where user_id = v_uid;
  return v_cycle.id;
end
$$;

-- Langkah 6. Tandai setup selesai. Draft dari tes Back Tap (layar app, bukan struk →
-- source_app 'unknown') sejak p_test_since dibuang supaya nggak nyangkut di "Perlu dicek".
create function public.complete_setup(p_test_since timestamptz)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  if p_test_since is not null then
    update public.drafts
    set status = 'discarded'
    where user_id = v_uid
      and status = 'pending'
      and source_app = 'unknown'
      and received_at >= p_test_since;
  end if;

  update public.profiles
  set setup_completed_at = now(), setup_step = null
  where user_id = v_uid;
end
$$;

-- ─────────────────────────────────────────────────────────────
-- 4. Grant
-- ─────────────────────────────────────────────────────────────

revoke execute on function public.compute_payday(smallint, text, date) from public, anon;
revoke execute on function public.effective_payday(uuid, date) from public, anon;
revoke execute on function public.ensure_cycle_for(uuid) from public, anon, authenticated;
revoke execute on function public.ensure_current_cycle() from public, anon;
revoke execute on function public.setup_save_wallets(jsonb) from public, anon;
revoke execute on function public.setup_save_payday(smallint, text, uuid) from public, anon;
revoke execute on function public.create_first_cycle(jsonb) from public, anon;
revoke execute on function public.complete_setup(timestamptz) from public, anon;

grant execute on function public.compute_payday(smallint, text, date) to authenticated, service_role;
grant execute on function public.effective_payday(uuid, date) to authenticated, service_role;
grant execute on function public.ensure_cycle_for(uuid) to service_role;
grant execute on function public.ensure_current_cycle() to authenticated, service_role;
grant execute on function public.setup_save_wallets(jsonb) to authenticated;
grant execute on function public.setup_save_payday(smallint, text, uuid) to authenticated;
grant execute on function public.create_first_cycle(jsonb) to authenticated;
grant execute on function public.complete_setup(timestamptz) to authenticated;
