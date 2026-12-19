-- F6 · Anggaran, gajian bulan ini, konfirmasi gaji (PRD bagian 3.2, 3.3, 6.2, 13 F6)
--
-- 1. Tabel next_budgets: rencana anggaran siklus depan ("Atur anggaran"). Siklus depan belum
--    punya baris di cycles, jadi rencananya disimpan per pos di sini, lalu dipakai (dan
--    dikosongkan) oleh ensure_cycle_for saat siklus baru dibuat.
-- 2. ensure_cycle_for: salin budget siklus lalu, lalu timpa dengan next_budgets kalau ada.
-- 3. RPC save_budgets (siklus berjalan), save_next_budgets (siklus depan).
-- 4. RPC set_next_payday: gajian berikutnya maju/mundur manual (payday_overrides) + geser
--    akhir siklus berjalan. Kalau tanggalnya hari ini, siklus baru langsung dibuat.
-- 5. RPC confirm_salary: isi gaji siklus + transaksi income, satu transaksi.

-- ─────────────────────────────────────────────────────────────
-- 1. next_budgets
-- ─────────────────────────────────────────────────────────────

create table public.next_budgets (
  user_id uuid not null references auth.users on delete cascade,
  category_id uuid not null,
  amount bigint not null default 0 check (amount >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, category_id),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

alter table public.next_budgets enable row level security;

create policy "own rows: select" on public.next_budgets for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own rows: insert" on public.next_budgets for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "own rows: update" on public.next_budgets for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows: delete" on public.next_budgets for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.next_budgets to authenticated;
grant all on public.next_budgets to service_role;

-- ─────────────────────────────────────────────────────────────
-- 2. ensure_cycle_for: pakai rencana siklus depan kalau ada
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
begin
  select payday_day into v_day from public.profiles where user_id = p_user_id;
  if v_day is null then
    return null; -- setup gajian belum diisi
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

-- ─────────────────────────────────────────────────────────────
-- 3. Simpan anggaran
-- ─────────────────────────────────────────────────────────────

-- p_items: [{ category_id, amount }]. Anggaran siklus yang dipilih (biasanya berjalan).
create function public.save_budgets(p_cycle_id uuid, p_items jsonb)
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
  if not exists (select 1 from public.cycles where id = p_cycle_id and user_id = v_uid) then
    raise exception 'Siklus nggak ketemu';
  end if;

  insert into public.budgets (user_id, cycle_id, category_id, amount)
  select v_uid, p_cycle_id, (item ->> 'category_id')::uuid, (item ->> 'amount')::bigint
  from jsonb_array_elements(p_items) as item
  on conflict (cycle_id, category_id) do update set amount = excluded.amount;
end
$$;

-- p_items: [{ category_id, amount }]. Rencana siklus depan, menggantikan rencana lama.
create function public.save_next_budgets(p_items jsonb)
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

  delete from public.next_budgets where user_id = v_uid;

  insert into public.next_budgets (user_id, category_id, amount)
  select v_uid, (item ->> 'category_id')::uuid, (item ->> 'amount')::bigint
  from jsonb_array_elements(p_items) as item;
end
$$;

-- ─────────────────────────────────────────────────────────────
-- 4. Gajian berikutnya maju/mundur
-- ─────────────────────────────────────────────────────────────

-- p_pay_date null = kembali ke aturan biasa. Hanya untuk gajian BERIKUTNYA (akhir siklus
-- berjalan), maksimal 10 hari dari tanggal nominal, dan nggak boleh sebelum hari ini.
create function public.set_next_payday(p_pay_date date)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.jkt_date(now());
  v_cycle public.cycles;
  v_month date;
  v_day smallint;
  v_nominal date;
  v_end date;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  select * into v_cycle
  from public.cycles
  where user_id = v_uid and starts_on <= v_today
  order by starts_on desc
  limit 1
  for update;
  if not found then
    raise exception 'Siklus nggak ketemu';
  end if;

  v_month := date_trunc('month', v_cycle.nominal_payday + interval '1 month')::date;
  select payday_day into v_day from public.profiles where user_id = v_uid;
  v_nominal := public.compute_payday(v_day, 'tetap', v_month);

  if p_pay_date is null then
    delete from public.payday_overrides where user_id = v_uid and month = v_month;
  else
    if p_pay_date < v_today then
      raise exception 'Tanggal gajian nggak boleh sebelum hari ini';
    end if;
    if p_pay_date <= v_cycle.starts_on or abs(p_pay_date - v_nominal) > 10 then
      raise exception 'Tanggal gajian kejauhan dari tanggal biasanya';
    end if;
    insert into public.payday_overrides (user_id, month, pay_date)
    values (v_uid, v_month, p_pay_date)
    on conflict (user_id, month) do update set pay_date = excluded.pay_date;
  end if;

  v_end := public.effective_payday(v_uid, v_month);
  if v_end <= v_cycle.starts_on then
    raise exception 'Tanggal gajian nggak valid';
  end if;
  update public.cycles set ends_on = v_end where id = v_cycle.id;

  -- Gajian dimajukan ke hari ini: siklus baru mulai sekarang.
  if v_end <= v_today then
    perform public.ensure_current_cycle();
  end if;
end
$$;

-- ─────────────────────────────────────────────────────────────
-- 5. Konfirmasi gaji
-- ─────────────────────────────────────────────────────────────

create function public.confirm_salary(p_cycle_id uuid, p_amount bigint, p_wallet_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cycle public.cycles;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal gaji nggak valid';
  end if;

  select * into v_cycle from public.cycles where id = p_cycle_id and user_id = v_uid for update;
  if not found then
    raise exception 'Siklus nggak ketemu';
  end if;
  if v_cycle.salary_confirmed_at is not null then
    raise exception 'Gaji siklus ini udah dikonfirmasi';
  end if;

  insert into public.transactions (user_id, type, amount, wallet_id, note, occurred_at, source)
  values (v_uid, 'income', p_amount, p_wallet_id, 'Gaji', now(), 'manual')
  returning id into v_id;

  update public.cycles
  set salary_amount = p_amount, salary_confirmed_at = now()
  where id = v_cycle.id;

  return v_id;
end
$$;

-- ─────────────────────────────────────────────────────────────
-- Grant
-- ─────────────────────────────────────────────────────────────

revoke execute on function public.save_budgets(uuid, jsonb) from public, anon;
revoke execute on function public.save_next_budgets(jsonb) from public, anon;
revoke execute on function public.set_next_payday(date) from public, anon;
revoke execute on function public.confirm_salary(uuid, bigint, uuid) from public, anon;

grant execute on function public.save_budgets(uuid, jsonb) to authenticated, service_role;
grant execute on function public.save_next_budgets(jsonb) to authenticated, service_role;
grant execute on function public.set_next_payday(date) to authenticated, service_role;
grant execute on function public.confirm_salary(uuid, bigint, uuid) to authenticated, service_role;
