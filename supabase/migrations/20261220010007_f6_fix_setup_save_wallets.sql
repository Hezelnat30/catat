-- Perbaikan: migration f6_savings_plan_fee tanpa sengaja mengganti setup_save_wallets dengan
-- versi lama berbasis nama (sebelum master data bank). Kembalikan versi berbasis bank_code,
-- ditambah rekening tabungan: item { kind: 'savings', name, opening_balance } tanpa bank.

create or replace function public.setup_save_wallets(p_wallets jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_bank public.banks;
  v_name text;
  v_sort smallint := 0;
  v_id uuid;
  v_kept uuid[] := '{}';
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  for v_item in select * from jsonb_array_elements(p_wallets) loop
    v_id := null;

    if v_item ->> 'kind' = 'savings' then
      v_name := btrim(coalesce(v_item ->> 'name', ''));
      if v_name = '' or length(v_name) > 40 then
        raise exception 'Nama rekening tabungan nggak valid';
      end if;

      select id into v_id
      from public.wallets
      where user_id = v_uid and archived_at is null and kind = 'savings' and lower(name) = lower(v_name)
      limit 1;

      if v_id is null then
        insert into public.wallets (user_id, name, opening_balance, sort, kind)
        values (v_uid, v_name, coalesce((v_item ->> 'opening_balance')::bigint, 0), v_sort, 'savings')
        returning id into v_id;
      else
        update public.wallets
        set opening_balance = coalesce((v_item ->> 'opening_balance')::bigint, 0),
            sort = v_sort
        where id = v_id;
      end if;
    else
      select * into v_bank from public.banks where code = v_item ->> 'bank_code' and is_active;
      if v_bank.code is null then
        raise exception 'Bank nggak dikenal';
      end if;

      select id into v_id
      from public.wallets
      where user_id = v_uid and archived_at is null and kind = 'regular'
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
    end if;

    v_kept := v_kept || v_id;
    v_sort := v_sort + 1;
  end loop;

  if not exists (select 1 from public.wallets where id = any (v_kept) and kind = 'regular') then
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

revoke all on function public.setup_save_wallets(jsonb) from public, anon;
grant execute on function public.setup_save_wallets(jsonb) to authenticated, service_role;
