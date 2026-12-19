-- F5: fee transfer nggak lagi diurus di transfer. Struk myBCA nggak menyebut fee (cuma muncul
-- di mutasi terpisah) dan sering gratis, jadi user mencatatnya sendiri lewat Tambah manual
-- ke pos yang dia mau. Transfer = satu baris. Kolom transactions.fee_transaction_id dibiarkan
-- (sudah ada sejak F1) tapi nggak diisi lagi.

-- Ganti dulu fungsi yang memanggil helper lama, baru helper-nya di-drop.
create or replace function public.undo_save_draft(p_draft_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_draft public.drafts := private.lock_own_draft(p_draft_id);
  v_key text;
  v_rule jsonb;
begin
  if v_draft.status <> 'saved' then
    raise exception 'Draft ini belum disimpan';
  end if;

  delete from public.transactions where draft_id = v_draft.id and user_id = v_uid;

  if v_draft.rule_touched then
    v_key := v_draft.rule_snapshot ->> 'merchant_key';
    v_rule := v_draft.rule_snapshot -> 'rule';
    if v_rule is null or jsonb_typeof(v_rule) = 'null' then
      delete from public.merchant_rules where user_id = v_uid and merchant_key = v_key;
    else
      update public.merchant_rules
      set display_name = v_rule ->> 'display_name',
          category_id = (v_rule ->> 'category_id')::uuid,
          wallet_id = (v_rule ->> 'wallet_id')::uuid,
          confirm_count = (v_rule ->> 'confirm_count')::int,
          last_confirmed_at = (v_rule ->> 'last_confirmed_at')::timestamptz
      where user_id = v_uid and merchant_key = v_key;
    end if;
  end if;

  update public.drafts
  set status = 'pending', rule_touched = false, rule_snapshot = null
  where id = v_draft.id;
end
$$;

create or replace function public.delete_transaction(p_transaction_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_draft_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  delete from public.transactions
  where id = p_transaction_id and user_id = v_uid
  returning draft_id into v_draft_id;
  if not found then
    raise exception 'Transaksi nggak ketemu';
  end if;

  -- Struknya boleh ditangkap ulang (PRD bagian 3.6).
  if v_draft_id is not null then
    update public.drafts
    set status = 'discarded', rule_touched = false, rule_snapshot = null
    where id = v_draft_id and user_id = v_uid;
  end if;
end
$$;

drop function public.save_transfer_draft(uuid, uuid, uuid, bigint, bigint, uuid, timestamptz);
drop function public.create_transfer(uuid, uuid, bigint, bigint, uuid, timestamptz, text);
drop function private.insert_transfer(uuid, uuid, bigint, bigint, uuid, timestamptz, text, text, public.drafts);
drop function private.remove_transaction(public.transactions);

create function public.save_transfer_draft(
  p_draft_id uuid,
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_amount bigint,
  p_occurred_at timestamptz
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_draft public.drafts := private.lock_own_draft(p_draft_id);
  v_tx uuid;
begin
  if v_draft.status <> 'pending' then
    raise exception 'Draft ini udah diproses';
  end if;

  insert into public.transactions (
    user_id, type, amount, from_wallet_id, to_wallet_id, occurred_at,
    source, source_app, ref, dedupe_key, draft_id
  )
  values (
    v_draft.user_id, 'transfer', p_amount, p_from_wallet_id, p_to_wallet_id, p_occurred_at,
    'shortcut', v_draft.source_app, v_draft.ref, v_draft.dedupe_key, v_draft.id
  )
  returning id into v_tx;

  update public.drafts
  set status = 'saved', rule_touched = false, rule_snapshot = null
  where id = v_draft.id;

  return v_tx;
end
$$;

-- Satu baris, tapi tetap RPC supaya validasinya sama dengan transfer dari draft (dipakai F6).
create function public.create_transfer(
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_amount bigint,
  p_occurred_at timestamptz,
  p_note text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  insert into public.transactions (user_id, type, amount, from_wallet_id, to_wallet_id, note, occurred_at, source)
  values (v_uid, 'transfer', p_amount, p_from_wallet_id, p_to_wallet_id, nullif(trim(p_note), ''), p_occurred_at, 'manual')
  returning id into v_tx;

  return v_tx;
end
$$;

revoke execute on function public.save_transfer_draft(uuid, uuid, uuid, bigint, timestamptz) from public, anon;
revoke execute on function public.create_transfer(uuid, uuid, bigint, timestamptz, text) from public, anon;
grant execute on function public.save_transfer_draft(uuid, uuid, uuid, bigint, timestamptz) to authenticated;
grant execute on function public.create_transfer(uuid, uuid, bigint, timestamptz, text) to authenticated;
