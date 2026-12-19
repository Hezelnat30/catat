-- Revisi F4: setup boleh pilih rekening dari daftar bank, bukan cuma BCA & BLU.
-- setup_save_wallets sekarang mengarsip rekening yang dihapus dari daftar dan melepas
-- rekening gaji kalau rekeningnya diarsip. Grant tetap (create or replace).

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
  v_kept uuid[] := '{}';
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
      )
      returning id into v_id;
    else
      update public.wallets
      set role = nullif(v_item ->> 'role', ''),
          last4 = nullif(v_item ->> 'last4', ''),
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
