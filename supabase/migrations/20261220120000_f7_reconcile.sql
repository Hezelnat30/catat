-- F7.1 · Cocokkan saldo: schema & RPC (PRD bagian 3.9, 5.2, 6.2, 13 F7.1)
--
-- 1. transactions: tipe 'adjustment' + kolom direction ('in' | 'out'), check bentuk per tipe.
--    Policy insert/update client menolak adjustment: adjustment cuma lahir dari reconcile_wallet
--    dan nggak bisa diedit (PRD 3.4). Hapus tetap boleh (delete_transaction).
-- 2. Tabel wallet_reconciliations (riwayat cocokkan). Client cuma select; tulis lewat RPC
--    security definer, jadi riwayat nggak bisa dipalsukan.
-- 3. Trigger before delete di transactions: transaksi yang dirujuk riwayat dihapus lewat jalur
--    apa pun (delete_transaction, undo_reconciliation) → riwayatnya diisi undone_at. Dipilih
--    trigger, bukan logika di delete_transaction, karena delete_transaction security invoker dan
--    authenticated nggak punya hak update di wallet_reconciliations. Satu tempat, semua jalur.
-- 4. wallet_balances menghitung adjustment (in = +, out = −). cycle_category_spend nggak diubah:
--    dia cuma menghitung expense & transfer ber-pos, adjustment selalu tanpa pos.
-- 5. RPC reconcile_wallet, undo_reconciliation (security definer), set_opening_balance.

-- ─────────────────────────────────────────────────────────────
-- 1. transactions: adjustment + direction
-- ─────────────────────────────────────────────────────────────

alter table public.transactions drop constraint transactions_type_check;
alter table public.transactions
  add constraint transactions_type_check
  check (type in ('expense', 'income', 'transfer', 'adjustment'));

alter table public.transactions
  add column direction text check (direction in ('in', 'out'));

alter table public.transactions drop constraint transactions_shape;
alter table public.transactions add constraint transactions_shape check (
  case type
    when 'expense' then wallet_id is not null and category_id is not null
      and from_wallet_id is null and to_wallet_id is null and fee_transaction_id is null
      and direction is null
    when 'income' then wallet_id is not null and category_id is null
      and from_wallet_id is null and to_wallet_id is null and fee_transaction_id is null
      and direction is null
    when 'transfer' then from_wallet_id is not null and to_wallet_id is not null
      and from_wallet_id <> to_wallet_id and wallet_id is null and direction is null
    when 'adjustment' then wallet_id is not null and direction is not null
      and category_id is null and from_wallet_id is null and to_wallet_id is null
      and fee_transaction_id is null and source = 'manual'
  end
);

drop policy "own rows: insert" on public.transactions;
drop policy "own rows: update" on public.transactions;

create policy "own rows: insert" on public.transactions for insert to authenticated
  with check (user_id = (select auth.uid()) and type <> 'adjustment');
create policy "own rows: update" on public.transactions for update to authenticated
  using (user_id = (select auth.uid()) and type <> 'adjustment')
  with check (user_id = (select auth.uid()) and type <> 'adjustment');

-- ─────────────────────────────────────────────────────────────
-- 2. wallet_reconciliations
-- ─────────────────────────────────────────────────────────────

create table public.wallet_reconciliations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  wallet_id uuid not null,
  app_balance bigint not null,    -- saldo di app SEBELUM transaksi penyelesaian, dihitung di RPC
  actual_balance bigint not null, -- yang diketik user
  diff bigint not null,           -- actual − app, disimpan (bukan dihitung ulang)
  resolution text not null check (resolution in ('matched', 'expense', 'income', 'adjustment')),
  transaction_id uuid,
  undone_at timestamptz,
  -- clock_timestamp, bukan now(): urutan "riwayat terakhir" (undo_reconciliation) tetap benar
  -- walaupun dua cocokkan terjadi dalam satu transaksi DB (skrip cek).
  created_at timestamptz not null default clock_timestamp(),
  unique (id, user_id),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id),
  -- Hapus transaksi → cuma transaction_id yang di-null-kan, user_id tetap (PG15+).
  foreign key (transaction_id, user_id) references public.transactions (id, user_id)
    on delete set null (transaction_id),
  check (diff = actual_balance - app_balance),
  -- transaction_id boleh null di hasil selain matched: setelah diurungkan transaksinya hilang.
  check (
    case resolution
      when 'matched' then diff = 0 and transaction_id is null
      when 'expense' then diff < 0
      when 'income' then diff > 0
      when 'adjustment' then diff <> 0
    end
  )
);

create index wallet_reconciliations_by_wallet
  on public.wallet_reconciliations (user_id, wallet_id, created_at desc);
-- Satu transaksi cuma milik satu riwayat; sekaligus index buat trigger & on delete set null.
create unique index wallet_reconciliations_tx
  on public.wallet_reconciliations (transaction_id) where transaction_id is not null;

alter table public.wallet_reconciliations enable row level security;

create policy "own rows: select" on public.wallet_reconciliations for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.wallet_reconciliations from anon, authenticated;
grant select on public.wallet_reconciliations to authenticated;
grant all on public.wallet_reconciliations to service_role;

-- ─────────────────────────────────────────────────────────────
-- 3. Trigger: transaksi yang dirujuk riwayat dihapus → undone_at
-- ─────────────────────────────────────────────────────────────

create function private.mark_reconciliation_undone()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Before delete: jalan sebelum FK on delete set null mengosongkan transaction_id.
  update public.wallet_reconciliations
  set undone_at = coalesce(undone_at, now())
  where transaction_id = old.id and user_id = old.user_id;
  return old;
end
$$;

revoke execute on function private.mark_reconciliation_undone() from public, anon, authenticated;

create trigger transactions_mark_reconciliation_undone
  before delete on public.transactions
  for each row execute function private.mark_reconciliation_undone();

-- ─────────────────────────────────────────────────────────────
-- 4. wallet_balances: + adjustment
-- ─────────────────────────────────────────────────────────────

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
      when t.type = 'adjustment' and t.wallet_id = w.id and t.direction = 'in' then t.amount
      when t.type = 'adjustment' and t.wallet_id = w.id and t.direction = 'out' then -t.amount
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

-- ─────────────────────────────────────────────────────────────
-- 5. RPC
-- ─────────────────────────────────────────────────────────────

-- Cocokkan saldo (PRD 3.9). p_expected_app_balance = saldo yang dilihat user di sheet; kalau
-- saldo sekarang beda (ada transaksi masuk saat sheet terbuka) → 'balance_changed', client
-- refetch & tampilkan ulang. Selisih 0 → riwayat matched, p_resolution diabaikan.
create function public.reconcile_wallet(
  p_wallet_id uuid,
  p_actual_balance bigint,
  p_expected_app_balance bigint,
  p_resolution text,
  p_category_id uuid,
  p_occurred_at timestamptz,
  p_note text
)
returns table (reconciliation_id uuid, transaction_id uuid, diff bigint)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_app bigint;
  v_diff bigint;
  v_tx uuid;
  v_rec uuid;
  v_note text := nullif(trim(p_note), '');
  v_at timestamptz := coalesce(p_occurred_at, now());
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if p_actual_balance is null or p_actual_balance < 0 then
    raise exception 'Saldo asli nggak valid';
  end if;

  -- Kunci rekening: dua cocokkan di rekening yang sama antre.
  perform 1 from public.wallets
  where id = p_wallet_id and user_id = v_uid and archived_at is null
  for update;
  if not found then
    raise exception 'Rekening nggak ketemu';
  end if;

  select b.balance into v_app from public.wallet_balances b where b.wallet_id = p_wallet_id;

  if p_expected_app_balance is distinct from v_app then
    raise exception 'balance_changed' using hint = 'Saldo di Catat berubah sejak sheet dibuka';
  end if;

  v_diff := p_actual_balance - v_app;

  if v_diff = 0 then
    insert into public.wallet_reconciliations (user_id, wallet_id, app_balance, actual_balance, diff, resolution)
    values (v_uid, p_wallet_id, v_app, p_actual_balance, 0, 'matched')
    returning id into v_rec;
    return query select v_rec, null::uuid, 0::bigint;
    return;
  end if;

  if p_resolution = 'expense' then
    if v_diff > 0 then
      raise exception 'Saldo asli lebih besar, jadi bukan pengeluaran yang lupa dicatat';
    end if;
    if p_category_id is null or not exists (
      select 1 from public.categories
      where id = p_category_id and user_id = v_uid
        and kind in ('fixed', 'flexible') and archived_at is null
    ) then
      raise exception 'Pilih pos pengeluaran';
    end if;
    insert into public.transactions (user_id, type, amount, wallet_id, category_id, note, occurred_at, source)
    values (v_uid, 'expense', -v_diff, p_wallet_id, p_category_id, v_note, v_at, 'manual')
    returning id into v_tx;
  elsif p_resolution = 'income' then
    if v_diff < 0 then
      raise exception 'Saldo asli lebih kecil, jadi bukan pemasukan yang lupa dicatat';
    end if;
    insert into public.transactions (user_id, type, amount, wallet_id, note, occurred_at, source)
    values (v_uid, 'income', v_diff, p_wallet_id, v_note, v_at, 'manual')
    returning id into v_tx;
  elsif p_resolution = 'adjustment' then
    insert into public.transactions (user_id, type, direction, amount, wallet_id, note, occurred_at, source)
    values (
      v_uid, 'adjustment', case when v_diff > 0 then 'in' else 'out' end,
      abs(v_diff), p_wallet_id, v_note, v_at, 'manual'
    )
    returning id into v_tx;
  else
    raise exception 'Pilih asal selisihnya';
  end if;

  insert into public.wallet_reconciliations (
    user_id, wallet_id, app_balance, actual_balance, diff, resolution, transaction_id
  )
  values (v_uid, p_wallet_id, v_app, p_actual_balance, v_diff, p_resolution, v_tx)
  returning id into v_rec;

  return query select v_rec, v_tx, v_diff;
end
$$;

-- Urungkan cocokkan (toast). Cuma riwayat terbaru rekening itu yang belum diurungkan.
-- Transaksinya dihapus (trigger mengisi undone_at), matched cukup diisi undone_at.
create function public.undo_reconciliation(p_reconciliation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_wallet_id uuid;
  v_rec public.wallet_reconciliations;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  select wallet_id into v_wallet_id
  from public.wallet_reconciliations
  where id = p_reconciliation_id and user_id = v_uid;
  if not found then
    raise exception 'Riwayat cocokkan nggak ketemu';
  end if;

  -- Urutan kunci sama dengan reconcile_wallet (wallet dulu) supaya nggak deadlock.
  perform 1 from public.wallets where id = v_wallet_id and user_id = v_uid for update;

  select * into v_rec
  from public.wallet_reconciliations
  where id = p_reconciliation_id
  for update;

  if v_rec.undone_at is not null then
    raise exception 'Cocokkan ini udah diurungkan';
  end if;
  if exists (
    select 1 from public.wallet_reconciliations r
    where r.user_id = v_uid and r.wallet_id = v_rec.wallet_id
      and r.undone_at is null and r.created_at > v_rec.created_at
  ) then
    raise exception 'Cuma cocokkan terakhir yang bisa diurungkan';
  end if;

  if v_rec.transaction_id is not null then
    delete from public.transactions where id = v_rec.transaction_id and user_id = v_uid;
  end if;

  update public.wallet_reconciliations
  set undone_at = coalesce(undone_at, now())
  where id = v_rec.id;
end
$$;

-- Saldo awal cuma boleh diubah selama rekening belum punya transaksi maupun riwayat cocokkan
-- (PRD 3.1). Setelah itu jalannya lewat Cocokkan saldo.
create function public.set_opening_balance(p_wallet_id uuid, p_amount bigint)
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
  if p_amount is null or p_amount < 0 then
    raise exception 'Saldo awal nggak valid';
  end if;

  perform 1 from public.wallets where id = p_wallet_id and user_id = v_uid for update;
  if not found then
    raise exception 'Rekening nggak ketemu';
  end if;

  if exists (
    select 1 from public.transactions t
    where t.user_id = v_uid and p_wallet_id in (t.wallet_id, t.from_wallet_id, t.to_wallet_id)
  ) or exists (
    select 1 from public.wallet_reconciliations r
    where r.user_id = v_uid and r.wallet_id = p_wallet_id
  ) then
    raise exception 'wallet_has_activity' using hint = 'Rekening udah punya transaksi atau riwayat cocokkan';
  end if;

  update public.wallets set opening_balance = p_amount where id = p_wallet_id;
end
$$;

revoke execute on function public.reconcile_wallet(uuid, bigint, bigint, text, uuid, timestamptz, text) from public, anon;
revoke execute on function public.undo_reconciliation(uuid) from public, anon;
revoke execute on function public.set_opening_balance(uuid, bigint) from public, anon;

grant execute on function public.reconcile_wallet(uuid, bigint, bigint, text, uuid, timestamptz, text) to authenticated, service_role;
grant execute on function public.undo_reconciliation(uuid) to authenticated, service_role;
grant execute on function public.set_opening_balance(uuid, bigint) to authenticated, service_role;
