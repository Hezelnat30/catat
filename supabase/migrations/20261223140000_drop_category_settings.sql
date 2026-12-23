-- Halaman Pengaturan → Pos anggaran dihapus (urutan + rekening default + jatuh tempo nggak kepakai).
-- RPC-nya ikut dibuang supaya nggak ada endpoint mati. Kolom categories.default_wallet_id tetap:
-- diisi waktu setup dan dipakai Tambah manual. due_day juga tetap (data lama, nggak dibaca UI).
drop function if exists public.reorder_categories(uuid[]);
drop function if exists public.update_category_settings(uuid, uuid, smallint);
