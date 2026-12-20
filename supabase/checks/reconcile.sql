-- Cek manual F7.1 · Cocokkan saldo (PRD bagian 3.9, 6.2, 12).
-- Jalankan di SQL Editor dashboard (role postgres). Semua perubahan di-rollback di akhir.
-- SQL Editor nggak menampilkan NOTICE: lolos = nggak ada error + baris 'RECONCILE OK'.
begin;

-- ── Seed sebagai postgres (bypass RLS) ─────────────────────────
--   A = aaaaaaaa-…   B = bbbbbbbb-…
insert into auth.users (id, email, aud, role, raw_user_meta_data)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a@check.local', 'authenticated', 'authenticated', '{"full_name":"User A"}'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'b@check.local', 'authenticated', 'authenticated', '{"full_name":"User B"}');

do $$
declare
  a uuid := 'aaaaaaaa-0000-0000-0000-000000000000';
  b uuid := 'bbbbbbbb-0000-0000-0000-000000000000';
  today date := public.jkt_date(now());
  w uuid;
  c uuid;
  cy uuid;
begin
  -- A: BCA saldo awal 2.600.000, pengeluaran Makan 5.000 hari ini → saldo app 2.595.000.
  insert into public.wallets (id, user_id, name, opening_balance)
    values ('aaaaaaaa-0000-0000-0000-0000000000a1', a, 'BCA', 2600000);
  insert into public.wallets (id, user_id, name, opening_balance)
    values ('aaaaaaaa-0000-0000-0000-0000000000a2', a, 'blu', 0);
  insert into public.categories (id, user_id, name, kind)
    values ('aaaaaaaa-0000-0000-0000-0000000000c1', a, 'Makan', 'flexible');
  insert into public.categories (id, user_id, name, kind)
    values ('aaaaaaaa-0000-0000-0000-0000000000c2', a, 'Nabung', 'saving');
  insert into public.cycles (user_id, starts_on, ends_on, nominal_payday)
    values (a, today - 5, today + 25, today - 5) returning id into cy;
  insert into public.budgets (user_id, cycle_id, category_id, amount)
    values (a, cy, 'aaaaaaaa-0000-0000-0000-0000000000c1', 1000000);
  insert into public.transactions (user_id, type, amount, wallet_id, category_id, occurred_at, source)
    values (a, 'expense', 5000, 'aaaaaaaa-0000-0000-0000-0000000000a1',
            'aaaaaaaa-0000-0000-0000-0000000000c1', now(), 'manual');

  -- B: satu rekening + satu riwayat matched.
  insert into public.wallets (user_id, name, opening_balance) values (b, 'BCA', 100) returning id into w;
  insert into public.wallet_reconciliations (user_id, wallet_id, app_balance, actual_balance, diff, resolution)
    values (b, w, 100, 100, 0, 'matched');
end
$$;

-- Check constraint: adjustment tanpa direction ditolak (dicek sebagai postgres).
do $$
begin
  begin
    insert into public.transactions (user_id, type, amount, wallet_id, occurred_at, source)
    values ('aaaaaaaa-0000-0000-0000-000000000000', 'adjustment', 1, 'aaaaaaaa-0000-0000-0000-0000000000a1', now(), 'manual');
    raise exception 'GAGAL: adjustment tanpa direction lolos check';
  exception when check_violation then null;
  end;
  begin
    insert into public.wallet_reconciliations (user_id, wallet_id, app_balance, actual_balance, diff, resolution)
    values ('aaaaaaaa-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-0000000000a1', 10, 5, -5, 'income');
    raise exception 'GAGAL: riwayat income dengan selisih minus lolos check';
  exception when check_violation then null;
  end;
end
$$;

-- ── Jadi user A ────────────────────────────────────────────────
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000000","role":"authenticated"}',
  true
);

do $$
declare
  a uuid := 'aaaaaaaa-0000-0000-0000-000000000000';
  bca uuid := 'aaaaaaaa-0000-0000-0000-0000000000a1';
  blu uuid := 'aaaaaaaa-0000-0000-0000-0000000000a2';
  makan uuid := 'aaaaaaaa-0000-0000-0000-0000000000c1';
  nabung uuid := 'aaaaaaaa-0000-0000-0000-0000000000c2';
  b_wallet uuid;
  b_rec uuid;
  r record;
  rec_adj uuid;
  rec_exp uuid;
  bal bigint;
  spent bigint;
  n int;
  t public.transactions;
  wr public.wallet_reconciliations;
begin
  -- RLS: A cuma lihat riwayat sendiri (B punya satu, A belum punya).
  select count(*) into n from public.wallet_reconciliations;
  assert n = 0, format('GAGAL select wallet_reconciliations: A lihat %s baris', n);

  -- Client nggak bisa menulis riwayat maupun membuat adjustment langsung.
  begin
    insert into public.wallet_reconciliations (user_id, wallet_id, app_balance, actual_balance, diff, resolution)
    values (a, bca, 0, 0, 0, 'matched');
    raise exception 'GAGAL: client bisa insert wallet_reconciliations';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.transactions (user_id, type, direction, amount, wallet_id, occurred_at, source)
    values (a, 'adjustment', 'out', 1000, bca, now(), 'manual');
    raise exception 'GAGAL: client bisa insert adjustment langsung';
  exception when insufficient_privilege then null;
  end;

  select balance into bal from public.wallet_balances where wallet_id = bca;
  assert bal = 2595000, format('GAGAL saldo awal tes: %s (harusnya 2.595.000)', bal);

  -- balance_changed: saldo yang dilihat client beda dengan saldo sekarang.
  begin
    perform public.reconcile_wallet(bca, 2550000, 2600000, 'adjustment', null, null, null);
    raise exception 'GAGAL: balance_changed nggak muncul';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
    assert sqlerrm = 'balance_changed', format('GAGAL balance_changed: dapat "%s"', sqlerrm);
  end;

  -- Kurang 45.000 · Nggak tahu → adjustment out. Anggaran nggak berubah.
  select * into r from public.reconcile_wallet(bca, 2550000, 2595000, 'adjustment', null, null, null);
  rec_adj := r.reconciliation_id;
  assert r.diff = -45000, format('GAGAL diff adjustment: %s', r.diff);
  select * into t from public.transactions where id = r.transaction_id;
  assert t.type = 'adjustment' and t.direction = 'out' and t.amount = 45000 and t.category_id is null,
    'GAGAL bentuk transaksi adjustment';
  select balance into bal from public.wallet_balances where wallet_id = bca;
  assert bal = 2550000, format('GAGAL saldo setelah adjustment: %s', bal);
  select sum(s.spent) into spent from public.cycle_category_spend s;
  assert spent = 5000, format('GAGAL adjustment ikut terhitung anggaran: terpakai %s', spent);
  select * into wr from public.wallet_reconciliations where id = rec_adj;
  assert wr.resolution = 'adjustment' and wr.app_balance = 2595000 and wr.actual_balance = 2550000,
    'GAGAL isi riwayat adjustment';

  -- Client nggak bisa mengedit adjustment (policy update): 0 baris kena.
  update public.transactions set note = 'edit' where id = r.transaction_id;
  get diagnostics n = row_count;
  assert n = 0, 'GAGAL: client bisa edit adjustment';

  -- Urungkan → saldo balik, riwayat Diurungkan, transaksi hilang.
  perform public.undo_reconciliation(rec_adj);
  select balance into bal from public.wallet_balances where wallet_id = bca;
  assert bal = 2595000, format('GAGAL saldo setelah urungkan: %s', bal);
  select * into wr from public.wallet_reconciliations where id = rec_adj;
  assert wr.undone_at is not null and wr.transaction_id is null, 'GAGAL riwayat setelah urungkan';
  assert not exists (select 1 from public.transactions where type = 'adjustment'), 'GAGAL adjustment masih ada';

  begin
    perform public.undo_reconciliation(rec_adj);
    raise exception 'GAGAL: bisa urungkan dua kali';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;

  -- Expense: pos tabungan & selisih lebih ditolak.
  begin
    perform public.reconcile_wallet(bca, 2550000, 2595000, 'expense', nabung, null, null);
    raise exception 'GAGAL: expense ke pos tabungan diterima';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;
  begin
    perform public.reconcile_wallet(bca, 2600000, 2595000, 'expense', makan, null, null);
    raise exception 'GAGAL: expense dengan saldo lebih diterima';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;

  -- Kurang 45.000 · Lupa dicatat (Makan) → pos Makan berkurang.
  select * into r from public.reconcile_wallet(bca, 2550000, 2595000, 'expense', makan, null, 'Lupa catat');
  rec_exp := r.reconciliation_id;
  select balance into bal from public.wallet_balances where wallet_id = bca;
  assert bal = 2550000, format('GAGAL saldo setelah expense: %s', bal);
  select s.spent into spent from public.cycle_category_spend s where s.category_id = makan;
  assert spent = 50000, format('GAGAL terpakai Makan: %s (harusnya 50.000)', spent);

  -- Saldo sama → matched tanpa transaksi.
  select * into r from public.reconcile_wallet(bca, 2550000, 2550000, 'adjustment', null, null, null);
  select * into wr from public.wallet_reconciliations where id = r.reconciliation_id;
  assert wr.resolution = 'matched' and wr.diff = 0 and wr.transaction_id is null and r.transaction_id is null,
    'GAGAL riwayat matched';

  -- Cuma riwayat terbaru yang bisa diurungkan.
  begin
    perform public.undo_reconciliation(rec_exp);
    raise exception 'GAGAL: riwayat lama bisa diurungkan';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;

  -- Lebih 50.000 · Pemasukan lupa dicatat.
  select * into r from public.reconcile_wallet(bca, 2600000, 2550000, 'income', null, null, null);
  select balance into bal from public.wallet_balances where wallet_id = bca;
  assert bal = 2600000, format('GAGAL saldo setelah income: %s', bal);

  -- Lebih 10.000 · Nggak tahu → adjustment in. Hapus lewat delete_transaction → Diurungkan.
  select * into r from public.reconcile_wallet(bca, 2610000, 2600000, 'adjustment', null, null, null);
  select * into t from public.transactions where id = r.transaction_id;
  assert t.direction = 'in', 'GAGAL direction adjustment lebih';
  select balance into bal from public.wallet_balances where wallet_id = bca;
  assert bal = 2610000, format('GAGAL saldo setelah adjustment in: %s', bal);

  perform public.delete_transaction(r.transaction_id);
  select * into wr from public.wallet_reconciliations where id = r.reconciliation_id;
  assert wr.undone_at is not null and wr.transaction_id is null, 'GAGAL hapus penyesuaian nggak mengisi undone_at';
  select balance into bal from public.wallet_balances where wallet_id = bca;
  assert bal = 2600000, format('GAGAL saldo setelah hapus penyesuaian: %s', bal);

  -- set_opening_balance: ditolak kalau ada aktivitas, boleh di rekening kosong.
  begin
    perform public.set_opening_balance(bca, 1);
    raise exception 'GAGAL: set_opening_balance di rekening aktif diterima';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
    assert sqlerrm = 'wallet_has_activity', format('GAGAL set_opening_balance: dapat "%s"', sqlerrm);
  end;
  perform public.set_opening_balance(blu, 750000);
  select balance into bal from public.wallet_balances where wallet_id = blu;
  assert bal = 750000, format('GAGAL set_opening_balance rekening kosong: %s', bal);

  -- Lintas user: rekening & riwayat B nggak bisa disentuh.
  select id into b_wallet from public.wallets where user_id <> a;
  assert b_wallet is null, 'GAGAL: A bisa lihat rekening B';
  begin
    perform public.reconcile_wallet('bbbbbbbb-0000-0000-0000-000000000000', 0, 0, 'adjustment', null, null, null);
    raise exception 'GAGAL: A bisa cocokkan rekening asing';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;

  raise notice 'RECONCILE OK';
end
$$;

-- Lintas user dengan id asli milik B (dibaca sebagai postgres, dipakai sebagai A).
reset role;
do $$
declare
  b_wallet uuid;
  b_rec uuid;
begin
  select id into b_wallet from public.wallets where user_id = 'bbbbbbbb-0000-0000-0000-000000000000';
  select id into b_rec from public.wallet_reconciliations where user_id = 'bbbbbbbb-0000-0000-0000-000000000000';
  perform set_config('check.b_wallet', b_wallet::text, true);
  perform set_config('check.b_rec', b_rec::text, true);
end
$$;

set local role authenticated;
do $$
begin
  begin
    perform public.reconcile_wallet(current_setting('check.b_wallet')::uuid, 100, 100, 'adjustment', null, null, null);
    raise exception 'GAGAL: A bisa cocokkan rekening B';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;
  begin
    perform public.undo_reconciliation(current_setting('check.b_rec')::uuid);
    raise exception 'GAGAL: A bisa urungkan riwayat B';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;
  begin
    perform public.set_opening_balance(current_setting('check.b_wallet')::uuid, 1);
    raise exception 'GAGAL: A bisa ubah saldo awal rekening B';
  exception when others then
    if sqlerrm like 'GAGAL%' then raise; end if;
  end;
end
$$;

select 'RECONCILE OK' as hasil;

rollback;
