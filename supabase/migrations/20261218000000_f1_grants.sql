-- F1 · Grant eksplisit untuk role Data API.
--
-- Project ini nggak otomatis memberi grant ke tabel baru (auto expose mati), jadi RLS saja
-- nggak cukup: tanpa GRANT, role `authenticated` langsung kena "permission denied".
-- Grant di sini mengikuti policy di 20261217000000_f1_schema.sql:
--   - nggak ada yang di-grant ke `anon`
--   - profiles & drafts: select + update saja
--   - connect_tokens: grant per kolom (sudah di migration sebelumnya), nggak diubah di sini

-- CRUD penuh untuk pemilik baris (dibatasi RLS).
grant select, insert, update, delete on
  public.wallets,
  public.categories,
  public.cycles,
  public.budgets,
  public.payday_overrides,
  public.transactions,
  public.merchant_rules,
  public.push_subscriptions
to authenticated;

grant select, update on public.profiles, public.drafts to authenticated;

-- View security_invoker: tetap kena RLS + grant tabel asalnya.
grant select on
  public.connect_tokens_safe,
  public.wallet_balances,
  public.cycle_category_spend
to authenticated;

grant execute on function public.jkt_date(timestamptz) to authenticated;

-- service_role (secret key) dipakai /api/capture, server function token, dan cron.
-- Role ini bypass RLS, tapi tetap butuh grant tabel.
grant all on all tables in schema public to service_role;
grant execute on function public.jkt_date(timestamptz) to service_role;
