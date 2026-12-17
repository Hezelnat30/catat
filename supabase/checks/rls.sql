begin;

-- ── Seed sebagai postgres (bypass RLS) ─────────────────────────
-- UUID tetap supaya gampang dibaca.
--   A = aaaaaaaa-…   B = bbbbbbbb-…
insert into auth.users (id, email, aud, role, raw_user_meta_data)
values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'a@check.local', 'authenticated', 'authenticated', '{"full_name":"User A"}'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'b@check.local', 'authenticated', 'authenticated', '{"full_name":"User B"}');

do $$
declare
  a uuid := 'aaaaaaaa-0000-0000-0000-000000000000';
  b uuid := 'bbbbbbbb-0000-0000-0000-000000000000';
  u uuid;
  w uuid;
  c uuid;
  cy uuid;
  tok uuid;
begin
  -- Trigger handle_new_user harus sudah bikin profiles.
  assert (select count(*) from public.profiles where user_id in (a, b)) = 2,
    'trigger handle_new_user nggak bikin profiles';

  foreach u in array array[a, b] loop
    insert into public.wallets (user_id, name, last4, opening_balance)
      values (u, 'BCA', '0371', 1000000) returning id into w;
    insert into public.categories (user_id, name, kind, default_wallet_id)
      values (u, 'Makan', 'flexible', w) returning id into c;
    insert into public.cycles (user_id, starts_on, ends_on, nominal_payday)
      values (u, '2026-11-25', '2026-12-25', '2026-11-25') returning id into cy;
    insert into public.budgets (user_id, cycle_id, category_id, amount) values (u, cy, c, 900000);
    insert into public.payday_overrides (user_id, month, pay_date) values (u, '2026-12-01', '2026-12-23');
    insert into public.transactions (user_id, type, amount, wallet_id, category_id, occurred_at, source)
      values (u, 'expense', 12000, w, c, '2026-12-16T02:11:15Z', 'manual');
    insert into public.merchant_rules (user_id, merchant_key, display_name, category_id, wallet_id)
      values (u, 'BUBUR AYAM', 'Bubur ayam', c, w);
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
      values (u, 'https://push.check.local/' || u, 'p', 'a');
    insert into public.connect_tokens (user_id, token_hash, label)
      values (u, 'hash-' || u, 'iPhone') returning id into tok;
    insert into public.drafts (user_id, raw_text, parse_status, dedupe_key, connect_token_id)
      values (u, 'teks', 'failed', 'unknown:' || u, tok);
  end loop;
end
$$;

-- FK komposit: user B nggak boleh merujuk wallet milik A (dicek sebagai postgres, RLS nggak berlaku).
do $$
begin
  begin
    insert into public.categories (user_id, name, kind, default_wallet_id)
    select 'bbbbbbbb-0000-0000-0000-000000000000', 'Curang', 'flexible', id
    from public.wallets where user_id = 'aaaaaaaa-0000-0000-0000-000000000000';
    raise exception 'GAGAL: kategori B bisa merujuk wallet A';
  exception when foreign_key_violation then null;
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
  b uuid := 'bbbbbbbb-0000-0000-0000-000000000000';
  t text;
  n int;
begin
  -- SELECT: cuma lihat baris sendiri di setiap tabel & view.
  foreach t in array array[
    'profiles', 'wallets', 'categories', 'cycles', 'budgets', 'payday_overrides',
    'drafts', 'transactions', 'merchant_rules', 'push_subscriptions',
    'wallet_balances', 'cycle_category_spend'
  ] loop
    execute format('select count(*) from public.%I', t) into n;
    assert n = 1, format('GAGAL select %s: A lihat %s baris (harusnya 1)', t, n);
    execute format('select count(*) from public.%I where user_id = %L', t, b) into n;
    assert n = 0, format('GAGAL select %s: A bisa lihat baris B', t);
  end loop;

  -- connect_tokens_safe nggak punya kolom user_id; cukup cek jumlahnya.
  select count(*) into n from public.connect_tokens_safe;
  assert n = 1, format('GAGAL select connect_tokens_safe: A lihat %s baris (harusnya 1)', n);

  -- UPDATE & DELETE baris B: 0 baris kena.
  foreach t in array array[
    'wallets', 'categories', 'cycles', 'budgets', 'payday_overrides',
    'transactions', 'merchant_rules', 'push_subscriptions'
  ] loop
    execute format('update public.%I set created_at = now() where user_id = %L', t, b);
    get diagnostics n = row_count;
    assert n = 0, format('GAGAL update %s: A bisa ubah baris B', t);
    execute format('delete from public.%I where user_id = %L', t, b);
    get diagnostics n = row_count;
    assert n = 0, format('GAGAL delete %s: A bisa hapus baris B', t);
  end loop;

  update public.profiles set display_name = 'x' where user_id = b;
  get diagnostics n = row_count;
  assert n = 0, 'GAGAL update profiles: A bisa ubah profil B';

  update public.drafts set status = 'discarded' where user_id = b;
  get diagnostics n = row_count;
  assert n = 0, 'GAGAL update drafts: A bisa ubah draft B';

  -- INSERT atas nama B: ditolak RLS.
  begin
    insert into public.wallets (user_id, name) values (b, 'Curang');
    raise exception 'GAGAL insert wallets: A bisa insert atas nama B';
  exception when insufficient_privilege then null;
  end;

  -- drafts: client nggak boleh insert sama sekali (bahkan untuk diri sendiri).
  begin
    insert into public.drafts (user_id, raw_text, parse_status, dedupe_key)
    values ('aaaaaaaa-0000-0000-0000-000000000000', 'palsu', 'failed', 'x');
    raise exception 'GAGAL insert drafts: client bisa memalsukan draft';
  exception when insufficient_privilege then null;
  end;

  -- drafts & profiles: nggak ada grant delete → langsung ditolak.
  begin
    delete from public.drafts;
    raise exception 'GAGAL delete drafts: client bisa hapus draft';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.profiles;
    raise exception 'GAGAL delete profiles: client bisa hapus profil';
  exception when insufficient_privilege then null;
  end;

  -- connect_tokens: token_hash nggak bisa dibaca, tulis apa pun ditolak.
  begin
    perform token_hash from public.connect_tokens;
    raise exception 'GAGAL: token_hash bisa dibaca client';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.connect_tokens (user_id, token_hash, label)
    values ('aaaaaaaa-0000-0000-0000-000000000000', 'h', 'x');
    raise exception 'GAGAL: client bisa insert connect_tokens';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.connect_tokens set revoked_at = now();
    raise exception 'GAGAL: client bisa update connect_tokens';
  exception when insufficient_privilege then null;
  end;

  raise notice 'RLS OK';
end
$$;

select 'RLS OK' as hasil;

rollback;
