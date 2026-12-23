-- F10 · Hardening: persempit grant update di profiles.
--
-- Sebelumnya authenticated punya UPDATE di semua kolom profiles (dibatasi RLS ke barisnya
-- sendiri). Lewat REST, user bisa mengubah payday_day / salary_wallet_id / setup_completed_at
-- langsung, melewati update_payday_settings yang ikut menggeser akhir siklus. Dampaknya cuma
-- ke data sendiri, tapi bikin siklus nggak konsisten.
--
-- Sekarang: update langsung cuma untuk kolom yang memang ditulis dari server function
-- (setup_step, toggle notif). Kolom lain hanya lewat RPC, yang dijadikan SECURITY DEFINER
-- karena privilege kolom berlaku juga di fungsi invoker. Keempat RPC sudah direview: semua
-- query memfilter user_id = auth.uid(), wallet gaji dijaga FK komposit (salary_wallet_id, user_id),
-- dan search_path = ''. create_first_cycle tetap invoker (cuma menulis setup_step).

revoke update on public.profiles from authenticated;
grant update (setup_step, notify_payday_soon, notify_payday, notify_idle) on public.profiles to authenticated;

alter function public.setup_save_wallets(jsonb) security definer;
alter function public.complete_setup(timestamptz) security definer;
alter function public.update_payday_settings(smallint, text, uuid) security definer;

-- setup_save_payday: sama seperti sebelumnya + ditolak setelah setup selesai, supaya ganti
-- gajian selalu lewat update_payday_settings (yang menyesuaikan siklus berjalan).
create or replace function public.setup_save_payday(p_day smallint, p_rule text, p_salary_wallet_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  if exists (select 1 from public.profiles where user_id = v_uid and setup_completed_at is not null) then
    raise exception 'Setup sudah selesai. Ubah gajian dari Pengaturan.';
  end if;

  update public.profiles
  set payday_day = p_day,
      payday_weekend_rule = p_rule,
      salary_wallet_id = p_salary_wallet_id,
      setup_step = 'anggaran'
  where user_id = v_uid;

  update public.wallets
  set is_salary_account = (id = p_salary_wallet_id)
  where user_id = v_uid;
end
$$;

revoke execute on function public.setup_save_payday(smallint, text, uuid) from public, anon;
grant execute on function public.setup_save_payday(smallint, text, uuid) to authenticated, service_role;
