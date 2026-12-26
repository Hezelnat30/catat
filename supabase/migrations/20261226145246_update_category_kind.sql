-- Ubah pos: jenis Utama/Sekunder ikut bisa diganti (PRD §6.2). p_kind null = jenis nggak berubah.
-- Di-drop dulu, bukan create or replace: parameter tambahan bakal jadi overload dan panggilan
-- 5 argumen dari app versi lama jadi ambigu. Pos tabungan dikecualikan karena terisi dari transfer.
drop function public.update_category_and_budget(uuid, uuid, text, bigint, boolean);

create function public.update_category_and_budget(
  p_cycle_id uuid,
  p_category_id uuid,
  p_name text,
  p_amount bigint,
  p_forward boolean,
  p_kind text default null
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
  if p_kind is not null and p_kind not in ('fixed', 'flexible') then
    raise exception 'Jenis pos nggak valid';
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
  if p_kind is not null and exists (
    select 1
    from public.categories
    where id = p_category_id and user_id = v_uid and kind = 'saving'
  ) then
    raise exception 'Jenis pos tabungan nggak bisa diubah';
  end if;

  update public.categories
  set name = v_name,
      kind = coalesce(p_kind, kind)
  where id = p_category_id and user_id = v_uid and archived_at is null;
  if not found then
    raise exception 'Pos nggak ketemu';
  end if;

  perform public.set_category_budget(p_cycle_id, p_category_id, p_amount, p_forward);
end
$$;

revoke execute on function public.update_category_and_budget(uuid, uuid, text, bigint, boolean, text) from public, anon;
grant execute on function public.update_category_and_budget(uuid, uuid, text, bigint, boolean, text) to authenticated;
