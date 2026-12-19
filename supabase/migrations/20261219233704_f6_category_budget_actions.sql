-- F6 revisi · Aksi per pos dari halaman detail pos (PRD bagian 9.3, log 20 Des 2026)
--
-- set_category_budget: ubah anggaran satu pos di satu siklus. Untuk siklus berjalan:
--   p_forward = true  → "bulan ini dan seterusnya": siklus baru menyalin angka ini (rencana
--                        siklus depan untuk pos ini dihapus).
--   p_forward = false → "bulan ini aja": siklus depan tetap pakai angka sebelumnya (disimpan
--                        di next_budgets untuk pos ini).
-- archive_category: hapus pos dari anggaran ke depan. Transaksi tetap ada. Anggaran siklus
--   berjalan ikut dihapus kecuali pos itu sudah dipakai (supaya sisa nggak jadi minus palsu).
-- add_category: pos baru + anggarannya di siklus yang dipilih, satu transaksi.

create function public.set_category_budget(
  p_cycle_id uuid,
  p_category_id uuid,
  p_amount bigint,
  p_forward boolean
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cycle public.cycles;
  v_old bigint;
  v_planned bigint;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if p_amount is null or p_amount < 0 then
    raise exception 'Nominal anggaran nggak valid';
  end if;

  select * into v_cycle from public.cycles where id = p_cycle_id and user_id = v_uid;
  if not found then
    raise exception 'Siklus nggak ketemu';
  end if;
  if not exists (
    select 1 from public.categories where id = p_category_id and user_id = v_uid and archived_at is null
  ) then
    raise exception 'Pos nggak ketemu';
  end if;

  select amount into v_old from public.budgets where cycle_id = p_cycle_id and category_id = p_category_id;
  v_old := coalesce(v_old, 0);

  insert into public.budgets (user_id, cycle_id, category_id, amount)
  values (v_uid, p_cycle_id, p_category_id, p_amount)
  on conflict (cycle_id, category_id) do update set amount = excluded.amount;

  -- Rencana siklus depan cuma relevan untuk siklus terbaru (yang berjalan).
  if exists (select 1 from public.cycles where user_id = v_uid and starts_on > v_cycle.starts_on) then
    return;
  end if;

  if p_forward then
    delete from public.next_budgets where user_id = v_uid and category_id = p_category_id;
  else
    select amount into v_planned from public.next_budgets where user_id = v_uid and category_id = p_category_id;
    insert into public.next_budgets (user_id, category_id, amount)
    values (v_uid, p_category_id, coalesce(v_planned, v_old))
    on conflict (user_id, category_id) do update set amount = excluded.amount, updated_at = now();
  end if;
end
$$;

create function public.archive_category(p_category_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cycle public.cycles;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  update public.categories
  set archived_at = now()
  where id = p_category_id and user_id = v_uid and archived_at is null;
  if not found then
    raise exception 'Pos nggak ketemu';
  end if;

  delete from public.next_budgets where user_id = v_uid and category_id = p_category_id;

  select * into v_cycle
  from public.cycles
  where user_id = v_uid
  order by starts_on desc
  limit 1;

  if found and not exists (
    select 1
    from public.transactions t
    where t.user_id = v_uid
      and t.type = 'expense'
      and t.category_id = p_category_id
      and public.jkt_date(t.occurred_at) >= v_cycle.starts_on
      and public.jkt_date(t.occurred_at) < v_cycle.ends_on
  ) then
    delete from public.budgets where cycle_id = v_cycle.id and category_id = p_category_id;
  end if;
end
$$;

create function public.add_category(p_name text, p_kind text, p_cycle_id uuid, p_amount bigint)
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
  if p_kind not in ('fixed', 'flexible') then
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

revoke execute on function public.set_category_budget(uuid, uuid, bigint, boolean) from public, anon;
revoke execute on function public.archive_category(uuid) from public, anon;
revoke execute on function public.add_category(text, text, uuid, bigint) from public, anon;

grant execute on function public.set_category_budget(uuid, uuid, bigint, boolean) to authenticated, service_role;
grant execute on function public.archive_category(uuid) to authenticated, service_role;
grant execute on function public.add_category(text, text, uuid, bigint) to authenticated, service_role;
