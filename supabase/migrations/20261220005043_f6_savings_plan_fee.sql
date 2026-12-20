-- F6 revisi 2 · Tabungan, rencana siklus depan disimpan sekaligus, fee transfer manual
-- (PRD log 20 Des 2026).
--
-- 1. wallets.kind: 'regular' | 'savings'. Rekening tabungan dipisah di Beranda.
-- 2. categories.kind tambah 'saving' (section Tabungan). Pos tabungan terisi dari transfer
--    ke rekening tabungan yang membawa category_id, bukan dari pengeluaran.
-- 3. categories.active_from: pos yang dibuat dari Rencana baru muncul mulai siklus depan.
-- 4. transactions_shape: transfer boleh membawa category_id (hanya pos tabungan, divalidasi RPC).
-- 5. View cycle_category_spend menghitung transfer ber-pos sebagai "terpakai" pos tabungan;
--    wallet_balances menambah kolom kind.
-- 6. create_transfer (ganti): pos tabungan + fee opsional (pengeluaran terpisah, satu transaksi).
-- 7. save_next_plan: rencana siklus depan + pos baru, satu RPC.
-- 8. setup_save_wallets & add_category menerima jenis baru.

alter table public.wallets
  add column kind text not null default 'regular' check (kind in ('regular', 'savings'));

alter table public.categories drop constraint categories_kind_check;
alter table public.categories
  add constraint categories_kind_check check (kind in ('fixed', 'flexible', 'saving'));

alter table public.categories add column active_from date;

alter table public.transactions drop constraint transactions_shape;
alter table public.transactions add constraint transactions_shape check (
  case type
    when 'expense' then wallet_id is not null and category_id is not null
      and from_wallet_id is null and to_wallet_id is null and fee_transaction_id is null
    when 'income' then wallet_id is not null and category_id is null
      and from_wallet_id is null and to_wallet_id is null and fee_transaction_id is null
    when 'transfer' then from_wallet_id is not null and to_wallet_id is not null
      and from_wallet_id <> to_wallet_id and wallet_id is null
  end
);

create or replace view public.wallet_balances
with (security_invoker = true) as
select
  w.id as wallet_id,
  w.user_id,
  w.name,
  w.archived_at,
  w.opening_balance,
  (w.opening_balance + coalesce(sum(
    case
      when t.type = 'income' and t.wallet_id = w.id then t.amount
      when t.type = 'expense' and t.wallet_id = w.id then -t.amount
      when t.type = 'transfer' and t.from_wallet_id = w.id then -t.amount
      when t.type = 'transfer' and t.to_wallet_id = w.id then t.amount
      else 0
    end
  ), 0))::bigint as balance,
  w.kind
from public.wallets w
left join public.transactions t
  on t.user_id = w.user_id
  and w.id in (t.wallet_id, t.from_wallet_id, t.to_wallet_id)
group by w.id;

-- Pos tabungan: "terpakai" = transfer ke rekening tabungan yang membawa pos itu.
-- Pos yang belum aktif (active_from > awal siklus) nggak muncul di siklus itu.
create or replace view public.cycle_category_spend
with (security_invoker = true) as
select
  c.id as cycle_id,
  c.user_id,
  cat.id as category_id,
  cat.name as category_name,
  cat.kind,
  cat.is_system,
  cat.sort,
  coalesce(b.amount, 0)::bigint as budget,
  coalesce(s.spent, 0)::bigint as spent,
  (coalesce(b.amount, 0) - coalesce(s.spent, 0))::bigint as remaining
from public.cycles c
join public.categories cat on cat.user_id = c.user_id
left join public.budgets b on b.cycle_id = c.id and b.category_id = cat.id
left join lateral (
  select sum(t.amount) as spent
  from public.transactions t
  where t.user_id = c.user_id
    and t.type in ('expense', 'transfer')
    and t.category_id = cat.id
    and public.jkt_date(t.occurred_at) >= c.starts_on
    and public.jkt_date(t.occurred_at) < c.ends_on
) s on true
where (cat.archived_at is null and (cat.active_from is null or cat.active_from <= c.starts_on))
  or b.id is not null
  or s.spent is not null;

drop function public.create_transfer(uuid, uuid, bigint, timestamptz, text);

create function public.create_transfer(
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_amount bigint,
  p_occurred_at timestamptz,
  p_note text,
  p_category_id uuid,
  p_fee bigint,
  p_fee_category_id uuid
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx uuid;
  v_to_kind text;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal transfer nggak valid';
  end if;
  if p_from_wallet_id = p_to_wallet_id then
    raise exception 'Rekening asal dan tujuan harus beda';
  end if;

  select kind into v_to_kind
  from public.wallets
  where id = p_to_wallet_id and user_id = v_uid and archived_at is null;
  if not found then
    raise exception 'Rekening tujuan nggak ketemu';
  end if;

  if p_category_id is not null then
    if v_to_kind <> 'savings' then
      raise exception 'Pos tabungan cuma buat transfer ke rekening tabungan';
    end if;
    if not exists (
      select 1 from public.categories
      where id = p_category_id and user_id = v_uid and kind = 'saving' and archived_at is null
    ) then
      raise exception 'Pos tabungan nggak ketemu';
    end if;
  end if;

  insert into public.transactions (user_id, type, amount, from_wallet_id, to_wallet_id, category_id, note, occurred_at, source)
  values (v_uid, 'transfer', p_amount, p_from_wallet_id, p_to_wallet_id, p_category_id, nullif(trim(p_note), ''), p_occurred_at, 'manual')
  returning id into v_tx;

  if coalesce(p_fee, 0) > 0 then
    if p_fee_category_id is null or not exists (
      select 1 from public.categories
      where id = p_fee_category_id and user_id = v_uid and kind <> 'saving' and archived_at is null
    ) then
      raise exception 'Pilih pos buat biaya admin';
    end if;
    insert into public.transactions (user_id, type, amount, wallet_id, category_id, note, occurred_at, source)
    values (v_uid, 'expense', p_fee, p_from_wallet_id, p_fee_category_id, 'Biaya admin transfer', p_occurred_at, 'manual');
  end if;

  return v_tx;
end
$$;

-- Rencana siklus depan: p_items [{category_id, amount}] = semua pos yang ada (menggantikan
-- next_budgets), p_new [{name, kind, amount}] = pos baru yang aktif mulai siklus depan.
create function public.save_next_plan(p_items jsonb, p_new jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cycle public.cycles;
  v_item jsonb;
  v_name text;
  v_kind text;
  v_amount bigint;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  select * into v_cycle
  from public.cycles
  where user_id = v_uid and starts_on <= public.jkt_date(now())
  order by starts_on desc
  limit 1;
  if not found then
    raise exception 'Siklus nggak ketemu';
  end if;

  delete from public.next_budgets where user_id = v_uid;

  for v_item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_amount := (v_item ->> 'amount')::bigint;
    if v_amount is null or v_amount < 0 then
      raise exception 'Nominal anggaran nggak valid';
    end if;
    if not exists (
      select 1 from public.categories
      where id = (v_item ->> 'category_id')::uuid and user_id = v_uid and archived_at is null
    ) then
      raise exception 'Pos nggak ketemu';
    end if;
    insert into public.next_budgets (user_id, category_id, amount)
    values (v_uid, (v_item ->> 'category_id')::uuid, v_amount);
  end loop;

  for v_item in select * from jsonb_array_elements(coalesce(p_new, '[]'::jsonb)) loop
    v_name := nullif(trim(v_item ->> 'name'), '');
    v_kind := v_item ->> 'kind';
    v_amount := (v_item ->> 'amount')::bigint;
    if v_name is null or length(v_name) > 40 then
      raise exception 'Nama pos nggak valid';
    end if;
    if v_kind not in ('fixed', 'flexible', 'saving') then
      raise exception 'Jenis pos nggak valid';
    end if;
    if v_amount is null or v_amount < 0 then
      raise exception 'Nominal anggaran nggak valid';
    end if;
    if exists (
      select 1 from public.categories
      where user_id = v_uid and archived_at is null and lower(name) = lower(v_name)
    ) then
      raise exception 'Pos "%" udah ada', v_name;
    end if;
    insert into public.categories (user_id, name, kind, sort, active_from)
    values (v_uid, v_name, v_kind, 999, v_cycle.ends_on)
    returning id into v_id;
    insert into public.next_budgets (user_id, category_id, amount) values (v_uid, v_id, v_amount);
  end loop;
end
$$;

create or replace function public.add_category(p_name text, p_kind text, p_cycle_id uuid, p_amount bigint)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := nullif(trim(p_name), '');
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if v_name is null or length(v_name) > 40 then
    raise exception 'Nama pos nggak valid';
  end if;
  if p_kind not in ('fixed', 'flexible', 'saving') then
    raise exception 'Jenis pos nggak valid';
  end if;
  if p_amount is null or p_amount < 0 then
    raise exception 'Nominal anggaran nggak valid';
  end if;
  if not exists (select 1 from public.cycles where id = p_cycle_id and user_id = v_uid) then
    raise exception 'Siklus nggak ketemu';
  end if;
  if exists (
    select 1 from public.categories
    where user_id = v_uid and archived_at is null and lower(name) = lower(v_name)
  ) then
    raise exception 'Pos dengan nama itu udah ada';
  end if;

  insert into public.categories (user_id, name, kind, sort)
  values (v_uid, v_name, p_kind, 999)
  returning id into v_id;

  insert into public.budgets (user_id, cycle_id, category_id, amount)
  values (v_uid, p_cycle_id, v_id, p_amount);

  return v_id;
end
$$;

-- Sama dengan versi F4, plus kolom kind ('regular' | 'savings').
create or replace function public.setup_save_wallets(p_wallets jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_sort smallint := 0;
  v_id uuid;
  v_kind text;
  v_kept uuid[] := '{}';
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  for v_item in select * from jsonb_array_elements(p_wallets) loop
    v_kind := case when v_item ->> 'kind' = 'savings' then 'savings' else 'regular' end;

    select id into v_id
    from public.wallets
    where user_id = v_uid and lower(name) = lower(v_item ->> 'name') and archived_at is null;

    if v_id is null then
      insert into public.wallets (user_id, name, role, last4, opening_balance, sort, kind)
      values (
        v_uid,
        v_item ->> 'name',
        nullif(v_item ->> 'role', ''),
        nullif(v_item ->> 'last4', ''),
        coalesce((v_item ->> 'opening_balance')::bigint, 0),
        v_sort,
        v_kind
      )
      returning id into v_id;
    else
      update public.wallets
      set role = nullif(v_item ->> 'role', ''),
          last4 = nullif(v_item ->> 'last4', ''),
          opening_balance = coalesce((v_item ->> 'opening_balance')::bigint, 0),
          sort = v_sort,
          kind = v_kind
      where id = v_id;
    end if;
    v_kept := v_kept || v_id;
    v_sort := v_sort + 1;
  end loop;

  if cardinality(v_kept) = 0 then
    raise exception 'Minimal satu rekening';
  end if;

  update public.wallets
  set archived_at = now()
  where user_id = v_uid and archived_at is null and id <> all (v_kept);

  update public.profiles
  set salary_wallet_id = null
  where user_id = v_uid and salary_wallet_id <> all (v_kept);

  update public.profiles set setup_step = 'gajian' where user_id = v_uid;
end
$$;

revoke execute on function public.create_transfer(uuid, uuid, bigint, timestamptz, text, uuid, bigint, uuid) from public, anon;
revoke execute on function public.save_next_plan(jsonb, jsonb) from public, anon;

grant execute on function public.create_transfer(uuid, uuid, bigint, timestamptz, text, uuid, bigint, uuid) to authenticated, service_role;
grant execute on function public.save_next_plan(jsonb, jsonb) to authenticated, service_role;
