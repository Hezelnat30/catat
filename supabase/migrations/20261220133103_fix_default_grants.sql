-- Samakan grant tabel dengan asumsi migration F1: nggak ada grant otomatis ke anon/authenticated.
--
-- Project dibuat ulang lewat CLI (pindah ke ap-southeast-1) dengan default privileges bawaan
-- Supabase: setiap tabel/view baru otomatis memberi ALL ke anon & authenticated. Project lama
-- dibuat dengan auto expose mati, jadi migration sebelumnya cuma menulis grant yang dibutuhkan.
-- Di sini: matikan default itu untuk objek berikutnya, cabut semua grant tabel, lalu grant ulang
-- persis seperti migration F1–F7. Grant fungsi nggak disentuh: tiap migration sudah me-revoke
-- dan me-grant fungsinya satu per satu. service_role tetap punya semua.

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- F1: CRUD penuh untuk pemilik baris (dibatasi RLS). F6: next_budgets.
grant select, insert, update, delete on
  public.wallets,
  public.categories,
  public.cycles,
  public.budgets,
  public.payday_overrides,
  public.transactions,
  public.merchant_rules,
  public.push_subscriptions,
  public.next_budgets
to authenticated;

-- F1: profiles & drafts cuma select + update.
grant select, update on public.profiles, public.drafts to authenticated;

-- F1 + F2: connect_tokens per kolom, token_hash tetap tertutup.
grant select (id, label, last_used_at, revoked_at, created_at, token_hint) on public.connect_tokens to authenticated;

-- F1, F4.1, F7: baca saja.
grant select on
  public.connect_tokens_safe,
  public.wallet_balances,
  public.cycle_category_spend,
  public.banks,
  public.master_options,
  public.wallet_reconciliations
to authenticated;

grant all on all tables in schema public to service_role;
