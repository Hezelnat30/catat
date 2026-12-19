-- Revisi F4: pos sistem jadi "Lainnya" (penampung fee transfer + pengeluaran kecil lain),
-- bukan "Biaya admin". create_first_cycle sekarang ikut mengubah nama pos sistem, jadi user
-- yang sudah pernah menyimpan langkah anggaran dengan nama lama ikut terganti.
-- Grant nggak berubah (create or replace mempertahankan grant fungsi).

-- Langkah 3. Pos anggaran + siklus pertama + budget-nya, satu transaksi.
-- p_budgets: [{ name, kind, amount, wallet_id, is_system }]. Pos dicocokkan dari nama;
-- pos non-sistem yang nggak ada di daftar diarsip. Pos sistem (penampung fee transfer) selalu ada.
-- Siklus dibuat di sini (bukan di langkah terakhir) supaya isian budget nggak perlu
-- disimpan sementara di tempat lain; mulainya tetap gajian efektif terakhir ≤ hari ini.
create or replace function public.create_first_cycle(p_budgets jsonb)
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
      set name = v_item ->> 'name',
          kind = v_item ->> 'kind',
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
