-- F2: satu koneksi Shortcut per user + petunjuk kode (PRD bagian 7.3, diubah 18 Des 2026).
--
-- - `token_hint`: 4 karakter awal & akhir token ("ct_97a8…3ecc") supaya user bisa mengenali
--   kode yang terpasang. Token utuh tetap nggak pernah disimpan, cuma hash-nya.
-- - Maksimal satu token aktif per user (unique index parsial).
-- - Ganti kode = cabut yang lama + buat yang baru → satu RPC (aturan: tulis >1 baris = 1 RPC).

alter table public.connect_tokens add column token_hint text;

create unique index connect_tokens_one_active_per_user
  on public.connect_tokens (user_id) where revoked_at is null;

-- Kolom baru ikut grant per kolom (token_hash tetap tertutup).
grant select (token_hint) on public.connect_tokens to authenticated;

-- Kolom baru ditambah di akhir, jadi `create or replace` aman dan grant view tetap.
create or replace view public.connect_tokens_safe
with (security_invoker = true) as
select id, label, last_used_at, revoked_at, created_at, token_hint
from public.connect_tokens;

-- Dipanggil server function lewat service role. `p_user_id` selalu dari sesi, bukan body.
-- security invoker: service_role bypass RLS, role lain nggak punya execute.
create function public.rotate_connect_token(p_user_id uuid, p_token_hash text, p_token_hint text)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
begin
  update public.connect_tokens
  set revoked_at = now()
  where user_id = p_user_id and revoked_at is null;

  insert into public.connect_tokens (user_id, token_hash, token_hint, label)
  values (p_user_id, p_token_hash, p_token_hint, 'Shortcut')
  returning id into v_id;

  return v_id;
end $$;

revoke execute on function public.rotate_connect_token(uuid, text, text) from public, anon, authenticated;
grant execute on function public.rotate_connect_token(uuid, text, text) to service_role;
