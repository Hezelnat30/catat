-- Revisi F4: nggak ada lagi pos sistem yang dikunci. Biaya admin (fee transfer, admin bulanan)
-- dicatat user sendiri ke pos mana pun. Pos sistem yang sudah terlanjur dibuat jadi pos biasa
-- (bisa diubah/diarsip). Kolom is_system + unique index-nya dibiarkan (nggak dipakai lagi).
update public.categories set is_system = false where is_system;
