-- cycle_category_spend: batas siklus dibandingkan langsung ke occurred_at, bukan lewat jkt_date().
--
-- jkt_date(t.occurred_at) membungkus kolomnya, jadi index transactions_by_time
-- (user_id, occurred_at) nggak bisa dipakai buat tanggal: seluruh riwayat user dibaca ulang
-- sekali per pos. Sekarang batasnya yang diubah jadi tengah malam Jakarta. Hasilnya sama,
-- kolom view nggak berubah, dan grant yang ada tetap berlaku (create or replace).

create or replace view public.cycle_category_spend
with (security_invoker = true) as
select
  c.id as cycle_id,
  c.user_id,
  cat.id as category_id,
  cat.name as category_name,
  cat.kind,
  cat.is_system,
  cat.sort,
  coalesce(b.amount, 0)::bigint as budget,
  coalesce(s.spent, 0)::bigint as spent,
  (coalesce(b.amount, 0) - coalesce(s.spent, 0))::bigint as remaining
from public.cycles c
join public.categories cat on cat.user_id = c.user_id
left join public.budgets b on b.cycle_id = c.id and b.category_id = cat.id
left join lateral (
  select sum(t.amount) as spent
  from public.transactions t
  where t.user_id = c.user_id
    and t.type in ('expense', 'transfer')
    and t.category_id = cat.id
    and t.occurred_at >= (c.starts_on::timestamp at time zone 'Asia/Jakarta')
    and t.occurred_at < (c.ends_on::timestamp at time zone 'Asia/Jakarta')
) s on true
where (cat.archived_at is null and (cat.active_from is null or cat.active_from <= c.starts_on))
  or b.id is not null
  or s.spent is not null;
