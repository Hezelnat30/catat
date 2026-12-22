-- Ganti nama pos dan nominalnya dalam satu transaksi (PRD §6.2).
create function public.update_category_and_budget(
  p_cycle_id uuid,
  p_category_id uuid,
  p_name text,
  p_amount bigint,
  p_forward boolean
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(coalesce(p_name, ''));
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;
  if v_name = '' or char_length(v_name) > 40 then
    raise exception 'Nama pos nggak valid';
  end if;
  if p_amount is null or p_amount < 0 then
    raise exception 'Nominal anggaran nggak valid';
  end if;
  if exists (
    select 1
    from public.categories
    where user_id = v_uid
      and id <> p_category_id
      and archived_at is null
      and lower(name) = lower(v_name)
  ) then
    raise exception 'Pos "%" udah ada', v_name;
  end if;

  update public.categories
  set name = v_name
  where id = p_category_id and user_id = v_uid and archived_at is null;
  if not found then
    raise exception 'Pos nggak ketemu';
  end if;

  perform public.set_category_budget(p_cycle_id, p_category_id, p_amount, p_forward);
end
$$;

revoke execute on function public.update_category_and_budget(uuid, uuid, text, bigint, boolean) from public, anon;
grant execute on function public.update_category_and_budget(uuid, uuid, text, bigint, boolean) to authenticated;
