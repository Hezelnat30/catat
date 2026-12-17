-- F1 · Auth & schema (PRD §5, urutan §13 F1)
--
-- Konvensi:
-- - Uang = bigint rupiah. Waktu = timestamptz. Batas tanggal = jkt_date().
-- - FK antar tabel milik user pakai FK komposit (id, user_id) supaya baris yang dirujuk
--   pasti milik user yang sama (§5.1), tanpa trigger.

-- ─────────────────────────────────────────────────────────────
-- 1. Helper
-- ─────────────────────────────────────────────────────────────

-- Ditandai IMMUTABLE supaya bisa dipakai di index & dioptimasi. Aslinya timezone()
-- cuma STABLE karena tzdata bisa berubah. Aman untuk Asia/Jakarta: offset tetap +07:00,
-- nggak ada DST sejak 1964, jadi hasil fungsi ini nggak akan berubah untuk input yang sama.
create function public.jkt_date(ts timestamptz)
returns date
language sql
immutable
parallel safe
set search_path = ''
as $$
  select (ts at time zone 'Asia/Jakarta')::date
$$;

-- ─────────────────────────────────────────────────────────────
-- 2. profiles (tanpa FK salary_wallet_id dulu) + trigger user baru (§5.4)
-- ─────────────────────────────────────────────────────────────

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text,
  payday_day smallint check (payday_day between 1 and 31),
  payday_weekend_rule text not null default 'maju'
    check (payday_weekend_rule in ('maju', 'mundur', 'tetap')),
  salary_wallet_id uuid,
  setup_step text,
  setup_completed_at timestamptz,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (user_id) do nothing;
  return new;
end
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- 3. wallets → categories → cycles → budgets → payday_overrides
-- ─────────────────────────────────────────────────────────────

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  role text,
  last4 char(4) check (last4 ~ '^[0-9]{4}$'),
  opening_balance bigint not null default 0,
  is_salary_account boolean not null default false,
  sort smallint not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  kind text not null check (kind in ('fixed', 'flexible')),
  default_wallet_id uuid,
  due_day smallint check (due_day between 1 and 31),
  is_system boolean not null default false,
  sort smallint not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (default_wallet_id, user_id) references public.wallets (id, user_id)
);

-- Tepat satu pos sistem (Biaya admin) per user.
create unique index categories_one_system_per_user on public.categories (user_id) where is_system;

create table public.cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  starts_on date not null,
  ends_on date not null, -- eksklusif
  nominal_payday date not null,
  is_early boolean not null default false,
  salary_amount bigint check (salary_amount > 0),
  salary_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, starts_on),
  unique (id, user_id),
  check (ends_on > starts_on)
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  cycle_id uuid not null,
  category_id uuid not null,
  amount bigint not null default 0 check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (cycle_id, category_id),
  foreign key (cycle_id, user_id) references public.cycles (id, user_id) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id)
);

create table public.payday_overrides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  month date not null check (extract(day from month) = 1), -- tanggal 1 bulan itu
  pay_date date not null,
  created_at timestamptz not null default now(),
  unique (user_id, month)
);

-- ─────────────────────────────────────────────────────────────
-- 4. FK profiles.salary_wallet_id (baru bisa setelah wallets ada)
-- ─────────────────────────────────────────────────────────────

alter table public.profiles
  add constraint profiles_salary_wallet_fk
  foreign key (salary_wallet_id, user_id) references public.wallets (id, user_id);

-- ─────────────────────────────────────────────────────────────
-- 5. connect_tokens → drafts → transactions → merchant_rules → push_subscriptions
-- ─────────────────────────────────────────────────────────────

create table public.connect_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  token_hash text not null unique,
  label text not null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'saved', 'discarded')),
  raw_text text not null,
  source_app text,
  parse_status text not null check (parse_status in ('ok', 'partial', 'failed')),
  parsed jsonb,
  suggested_category_id uuid,
  suggested_wallet_id uuid,
  ref text,
  dedupe_key text not null,
  connect_token_id uuid,
  rule_touched boolean not null default false,
  rule_snapshot jsonb,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (suggested_category_id, user_id) references public.categories (id, user_id),
  foreign key (suggested_wallet_id, user_id) references public.wallets (id, user_id),
  foreign key (connect_token_id, user_id) references public.connect_tokens (id, user_id)
);

-- Draft yang dibuang boleh ditangkap ulang (§3.6).
create unique index drafts_dedupe_active on public.drafts (user_id, dedupe_key) where status <> 'discarded';
create index drafts_rate_limit on public.drafts (connect_token_id, received_at);
create index drafts_inbox on public.drafts (user_id, status, received_at desc);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  type text not null check (type in ('expense', 'income', 'transfer')),
  amount bigint not null check (amount > 0),
  wallet_id uuid,
  category_id uuid,
  from_wallet_id uuid,
  to_wallet_id uuid,
  fee_transaction_id uuid,
  merchant text,
  note text,
  occurred_at timestamptz not null,
  source text not null check (source in ('shortcut', 'manual')),
  source_app text,
  ref text,
  dedupe_key text,
  draft_id uuid,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id),
  foreign key (category_id, user_id) references public.categories (id, user_id),
  foreign key (from_wallet_id, user_id) references public.wallets (id, user_id),
  foreign key (to_wallet_id, user_id) references public.wallets (id, user_id),
  foreign key (fee_transaction_id, user_id) references public.transactions (id, user_id),
  foreign key (draft_id, user_id) references public.drafts (id, user_id),
  constraint transactions_shape check (
    case type
      when 'expense' then wallet_id is not null and category_id is not null
        and from_wallet_id is null and to_wallet_id is null and fee_transaction_id is null
      when 'income' then wallet_id is not null and category_id is null
        and from_wallet_id is null and to_wallet_id is null and fee_transaction_id is null
      when 'transfer' then from_wallet_id is not null and to_wallet_id is not null
        and from_wallet_id <> to_wallet_id and wallet_id is null and category_id is null
    end
  )
);

create unique index transactions_dedupe on public.transactions (user_id, dedupe_key) where dedupe_key is not null;
create index transactions_by_time on public.transactions (user_id, occurred_at desc);
create index transactions_fee on public.transactions (fee_transaction_id) where fee_transaction_id is not null;

create table public.merchant_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  merchant_key text not null,
  display_name text not null,
  category_id uuid not null,
  wallet_id uuid not null,
  confirm_count int not null default 1,
  last_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, merchant_key),
  foreign key (category_id, user_id) references public.categories (id, user_id),
  foreign key (wallet_id, user_id) references public.wallets (id, user_id)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  last_success_at timestamptz,
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- 6. RLS (§5.1) — pakai (select auth.uid()) supaya dievaluasi sekali per query
-- ─────────────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.categories enable row level security;
alter table public.cycles enable row level security;
alter table public.budgets enable row level security;
alter table public.payday_overrides enable row level security;
alter table public.connect_tokens enable row level security;
alter table public.drafts enable row level security;
alter table public.transactions enable row level security;
alter table public.merchant_rules enable row level security;
alter table public.push_subscriptions enable row level security;

-- Tabel dengan akses CRUD penuh untuk pemiliknya.
do $$
declare
  t text;
begin
  foreach t in array array[
    'wallets', 'categories', 'cycles', 'budgets', 'payday_overrides',
    'transactions', 'merchant_rules', 'push_subscriptions'
  ] loop
    execute format(
      'create policy "own rows: select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "own rows: delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end
$$;

-- profiles: dibuat trigger, nggak pernah dihapus dari client → select & update saja.
create policy "own rows: select" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own rows: update" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- drafts: dibuat /api/capture (service role), status diubah lewat RPC → select & update saja.
create policy "own rows: select" on public.drafts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own rows: update" on public.drafts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- connect_tokens: select saja (kolom dibatasi di langkah 7).
create policy "own rows: select" on public.connect_tokens for select to authenticated
  using (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────
-- 7. Grant per kolom connect_tokens (§5.3)
-- ─────────────────────────────────────────────────────────────

revoke select, insert, update, delete on public.connect_tokens from authenticated, anon;
grant select (id, label, last_used_at, revoked_at, created_at) on public.connect_tokens to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 8. View (security_invoker → RLS tabel asal tetap berlaku)
-- ─────────────────────────────────────────────────────────────

create view public.connect_tokens_safe
with (security_invoker = true) as
select id, label, last_used_at, revoked_at, created_at
from public.connect_tokens;

-- Saldo = saldo awal + pemasukan − pengeluaran − transfer keluar + transfer masuk (§3.1).
create view public.wallet_balances
with (security_invoker = true) as
select
  w.id as wallet_id,
  w.user_id,
  w.name,
  w.archived_at,
  w.opening_balance,
  (w.opening_balance + coalesce(sum(
    case
      when t.type = 'income' and t.wallet_id = w.id then t.amount
      when t.type = 'expense' and t.wallet_id = w.id then -t.amount
      when t.type = 'transfer' and t.from_wallet_id = w.id then -t.amount
      when t.type = 'transfer' and t.to_wallet_id = w.id then t.amount
      else 0
    end
  ), 0))::bigint as balance
from public.wallets w
left join public.transactions t
  on t.user_id = w.user_id
  and w.id in (t.wallet_id, t.from_wallet_id, t.to_wallet_id)
group by w.id;

-- Per siklus × pos: budget, terpakai, sisa. Mapping ke siklus pakai tanggal Jakarta (§5.3).
-- Pos yang diarsip tetap muncul kalau punya budget atau pengeluaran di siklus itu.
create view public.cycle_category_spend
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
    and t.type = 'expense'
    and t.category_id = cat.id
    and public.jkt_date(t.occurred_at) >= c.starts_on
    and public.jkt_date(t.occurred_at) < c.ends_on
) s on true
where cat.archived_at is null or b.id is not null or s.spent is not null;
