-- F9.2 · Push (PRD bagian 7.2 & 11).
--
-- 1. Toggle notif per jenis di profiles (default nyala). profiles sudah bisa di-update
--    pemiliknya lewat RLS, jadi toggle disimpan langsung tanpa RPC.
-- 2. push_log: satu baris per notif yang terkirim. Dipakai buat "maks 1 notif per hari"
--    dan "Lupa nyatet sekali per periode diam". Cuma service_role (cron) yang baca/tulis.
-- 3. save_push_subscription: simpan subscription dari HP ini untuk user yang login.
-- 4. daily_push_plan: notif apa yang perlu dikirim hari ini, per user (dipanggil cron).

alter table public.profiles
  add column notify_payday_soon boolean not null default true,
  add column notify_payday boolean not null default true,
  add column notify_idle boolean not null default true;

create table public.push_log (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('payday_soon', 'payday', 'idle')),
  sent_on date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, sent_on)
);

alter table public.push_log enable row level security;
-- Tanpa policy untuk authenticated: user nggak perlu baca log ini.
revoke all on public.push_log from anon, authenticated;
grant all on public.push_log to service_role;

-- SECURITY DEFINER karena endpoint unik global: HP yang sama bisa sebelumnya terdaftar atas
-- akun lain (ganti akun). Baris itu milik user lain, jadi RLS menolak update-nya. Endpoint
-- cuma diketahui browser yang memegangnya, dan user_id selalu dari auth.uid(), bukan input.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or length(p_endpoint) > 1000
     or coalesce(length(p_p256dh), 0) not between 1 and 200
     or coalesce(length(p_auth), 0) not between 1 and 100 then
    raise exception 'invalid_subscription';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_user_id, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent,
        last_success_at = null,
        created_at = now();
end;
$$;

-- Satu baris per user yang perlu dikirimi notif hari ini (tanggal Jakarta). Prioritas:
-- hari gajian > H-3 > Lupa nyatet; user yang hari ini sudah dapat notif dilewati.
create function public.daily_push_plan()
returns table (user_id uuid, kind text, salary_wallet_name text)
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (
    select public.jkt_date(now()) as d
  ),
  candidates as (
    select
      p.user_id,
      p.notify_payday_soon,
      p.notify_payday,
      p.notify_idle,
      c.starts_on,
      c.ends_on,
      c.salary_confirmed_at,
      w.name as salary_wallet_name,
      greatest(
        (select max(public.jkt_date(t.created_at)) from public.transactions t where t.user_id = p.user_id),
        (select max(public.jkt_date(dr.received_at)) from public.drafts dr where dr.user_id = p.user_id),
        public.jkt_date(p.setup_completed_at)
      ) as last_activity_on,
      (select max(l.sent_on) from public.push_log l where l.user_id = p.user_id and l.kind = 'idle') as last_idle_on,
      today.d
    from public.profiles p
    cross join today
    left join lateral (
      select cy.starts_on, cy.ends_on, cy.salary_confirmed_at
      from public.cycles cy
      where cy.user_id = p.user_id and cy.starts_on <= today.d and cy.ends_on > today.d
      order by cy.starts_on desc
      limit 1
    ) c on true
    left join public.wallets w on w.id = p.salary_wallet_id and w.user_id = p.user_id
    where p.setup_completed_at is not null
      and exists (select 1 from public.push_subscriptions s where s.user_id = p.user_id)
      and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.sent_on = today.d)
  ),
  planned as (
    select
      user_id,
      salary_wallet_name,
      case
        when notify_payday and starts_on = d and salary_confirmed_at is null then 'payday'
        when notify_payday_soon and ends_on - 3 = d then 'payday_soon'
        -- Diam 3 hari, dan belum diingatkan sejak catatan terakhir.
        when notify_idle and last_activity_on <= d - 3 and (last_idle_on is null or last_idle_on <= last_activity_on) then 'idle'
      end as kind
    from candidates
  )
  select user_id, kind, salary_wallet_name from planned where kind is not null;
$$;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated, service_role;

revoke execute on function public.daily_push_plan() from public, anon, authenticated;
grant execute on function public.daily_push_plan() to service_role;
