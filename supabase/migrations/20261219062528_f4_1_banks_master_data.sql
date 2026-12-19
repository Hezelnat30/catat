-- F4.1: master data bank + pintu tunggal master data.
-- Pola master data (PRD bagian 5): satu jenis = satu tabel (code slug permanen, name, sort,
-- is_active), lalu digabung di view master_options dengan kolom seragam (type, code, name, sort).

-- ─────────────────────────────────────────────────────────────
-- 1. Tabel banks
-- ─────────────────────────────────────────────────────────────
create table public.banks (
  code text primary key check (code ~ '^[a-z0-9-]+$'),
  name text not null,
  sort smallint not null default 0,
  -- Struk bank ini sudah dibaca parser (PRD bagian 8).
  receipt_supported boolean not null default false,
  is_active boolean not null default true
);

insert into public.banks (code, name, sort, receipt_supported) values
  ('bca', 'BCA', 1, true),
  ('blu', 'blu', 2, true),
  ('mandiri', 'Mandiri', 3, false),
  ('bri', 'BRI', 4, false),
  ('bni', 'BNI', 5, false),
  ('bsi', 'BSI', 6, false),
  ('cimb-niaga', 'CIMB Niaga', 7, false),
  ('permata', 'Permata', 8, false),
  ('danamon', 'Danamon', 9, false),
  ('btn', 'BTN', 10, false),
  ('jago', 'Jago', 11, false),
  ('seabank', 'SeaBank', 12, false),
  ('jenius', 'Jenius', 13, false),
  ('bank-neo', 'Bank Neo', 14, false),
  ('allo-bank', 'Allo Bank', 15, false),
  ('superbank', 'Superbank', 16, false),
  ('krom', 'Krom', 17, false);

alter table public.banks enable row level security;
create policy "master data: select" on public.banks for select to authenticated using (true);

revoke all on public.banks from anon, authenticated;
grant select on public.banks to authenticated;
grant all on public.banks to service_role;

-- ─────────────────────────────────────────────────────────────
-- 2. wallets.bank_code (nullable: rekening lama/khusus boleh tanpa bank)
-- ─────────────────────────────────────────────────────────────
alter table public.wallets add column bank_code text references public.banks (code);

update public.wallets w
set bank_code = b.code
from public.banks b
where w.bank_code is null and lower(w.name) = lower(b.name);

-- ─────────────────────────────────────────────────────────────
-- 3. View master_options: format seragam buat semua dropdown
-- ─────────────────────────────────────────────────────────────
create view public.master_options
with (security_invoker = true) as
select 'bank'::text as type, code, name, sort from public.banks where is_active;

revoke all on public.master_options from anon, authenticated;
grant select on public.master_options to authenticated;
grant select on public.master_options to service_role;

-- ─────────────────────────────────────────────────────────────
-- 4. setup_save_wallets: item = { bank_code, opening_balance }. Nama rekening = banks.name.
-- ─────────────────────────────────────────────────────────────
create or replace function public.setup_save_wallets(p_wallets jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_bank public.banks;
  v_sort smallint := 0;
  v_id uuid;
  v_kept uuid[] := '{}';
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  for v_item in select * from jsonb_array_elements(p_wallets) loop
    select * into v_bank from public.banks where code = v_item ->> 'bank_code' and is_active;
    if v_bank.code is null then
      raise exception 'Bank nggak dikenal';
    end if;

    v_id := null;
    select id into v_id
    from public.wallets
    where user_id = v_uid and archived_at is null
      and (bank_code = v_bank.code or (bank_code is null and lower(name) = lower(v_bank.name)))
    limit 1;

    if v_id is null then
      insert into public.wallets (user_id, name, bank_code, opening_balance, sort)
      values (v_uid, v_bank.name, v_bank.code, coalesce((v_item ->> 'opening_balance')::bigint, 0), v_sort)
      returning id into v_id;
    else
      update public.wallets
      set name = v_bank.name,
          bank_code = v_bank.code,
          opening_balance = coalesce((v_item ->> 'opening_balance')::bigint, 0),
          sort = v_sort
      where id = v_id;
    end if;

    v_kept := v_kept || v_id;
    v_sort := v_sort + 1;
  end loop;

  if cardinality(v_kept) = 0 then
    raise exception 'Minimal satu rekening';
  end if;

  -- Rekening yang dihapus dari daftar diarsip (nggak dihapus: bisa saja sudah dirujuk).
  update public.wallets
  set archived_at = now()
  where user_id = v_uid and archived_at is null and id <> all (v_kept);

  update public.profiles
  set salary_wallet_id = null
  where user_id = v_uid and salary_wallet_id <> all (v_kept);

  update public.profiles set setup_step = 'gajian' where user_id = v_uid;
end
$$;
