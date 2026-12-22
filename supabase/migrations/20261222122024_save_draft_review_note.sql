-- Simpan catatan review dalam transaksi yang sama dengan save draft.
-- Wrapper mempertahankan RPC lama agar deployment lama tetap bisa menyimpan draft.

create function public.save_draft_with_note(
  p_draft_id uuid,
  p_amount bigint,
  p_category_id uuid,
  p_wallet_id uuid,
  p_occurred_at timestamptz,
  p_merchant text,
  p_merchant_key text,
  p_remember boolean,
  p_note text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_transaction_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  v_transaction_id := public.save_draft(
    p_draft_id,
    p_amount,
    p_category_id,
    p_wallet_id,
    p_occurred_at,
    p_merchant,
    p_merchant_key,
    p_remember
  );

  update public.transactions
  set note = nullif(trim(coalesce(p_note, '')), '')
  where id = v_transaction_id and user_id = v_uid;
  if not found then
    raise exception 'Transaksi nggak ketemu';
  end if;

  return v_transaction_id;
end
$$;

create function public.save_transfer_draft_with_note(
  p_draft_id uuid,
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_amount bigint,
  p_occurred_at timestamptz,
  p_note text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_transaction_id uuid;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  v_transaction_id := public.save_transfer_draft(
    p_draft_id,
    p_from_wallet_id,
    p_to_wallet_id,
    p_amount,
    p_occurred_at
  );

  update public.transactions
  set note = nullif(trim(coalesce(p_note, '')), '')
  where id = v_transaction_id and user_id = v_uid;
  if not found then
    raise exception 'Transaksi nggak ketemu';
  end if;

  return v_transaction_id;
end
$$;

revoke execute on function public.save_draft_with_note(uuid, bigint, uuid, uuid, timestamptz, text, text, boolean, text) from public, anon;
revoke execute on function public.save_transfer_draft_with_note(uuid, uuid, uuid, bigint, timestamptz, text) from public, anon;
grant execute on function public.save_draft_with_note(uuid, bigint, uuid, uuid, timestamptz, text, text, boolean, text) to authenticated;
grant execute on function public.save_transfer_draft_with_note(uuid, uuid, uuid, bigint, timestamptz, text) to authenticated;
