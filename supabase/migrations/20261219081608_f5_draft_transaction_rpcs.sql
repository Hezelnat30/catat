-- F5: RPC review draft & transaksi (PRD bagian 6.2). Semua security invoker (kena RLS),
-- satu RPC = satu transaksi DB.
--
-- Catatan rule_snapshot: disimpan sebagai { "merchant_key": text, "rule": <baris lama> | null }.
-- `merchant_key` perlu ikut disimpan supaya undo bisa menghapus rule yang baru dibuat
-- (PRD lama: "snapshot null = rule belum ada", tapi tanpa key nggak tahu rule mana).

-- Helper ditaruh di schema `private` (nggak diekspos Data API). Tetap di-grant ke authenticated
-- karena RPC security invoker memanggilnya dengan role pemanggil; RLS tetap berlaku.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────
-- Helper: draft milik user yang login, dikunci untuk update.
-- ─────────────────────────────────────────────────────────────
create function private.lock_own_draft(p_draft_id uuid)
returns public.drafts
language plpgsql
set search_path = ''
as $$
declare
  v_draft public.drafts;
begin
  if auth.uid() is null then
    raise exception 'Belum login';
  end if;
  select * into v_draft from public.drafts where id = p_draft_id and user_id = auth.uid() for update;
  if v_draft.id is null then
    raise exception 'Draft nggak ketemu';
  end if;
  return v_draft;
end
$$;

-- ─────────────────────────────────────────────────────────────
-- save_draft: draft pengeluaran → transaksi expense (+ ingatan merchant kalau dicentang)
-- ─────────────────────────────────────────────────────────────
create function public.save_draft(
  p_draft_id uuid,
  p_amount bigint,
  p_category_id uuid,
  p_wallet_id uuid,
  p_occurred_at timestamptz,
  p_merchant text,
  p_merchant_key text,
  p_remember boolean
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_draft public.drafts := private.lock_own_draft(p_draft_id);
  v_tx uuid;
  v_old jsonb;
begin
  if v_draft.status <> 'pending' then
    raise exception 'Draft ini udah diproses';
  end if;

  insert into public.transactions (
    user_id, type, amount, wallet_id, category_id, merchant, occurred_at,
    source, source_app, ref, dedupe_key, draft_id
  )
  values (
    v_uid, 'expense', p_amount, p_wallet_id, p_category_id, nullif(trim(p_merchant), ''), p_occurred_at,
    'shortcut', v_draft.source_app, v_draft.ref, v_draft.dedupe_key, v_draft.id
  )
  returning id into v_tx;

  if p_remember and coalesce(p_merchant_key, '') <> '' then
    select to_jsonb(r) into v_old
    from public.merchant_rules r
    where r.user_id = v_uid and r.merchant_key = p_merchant_key;

    insert into public.merchant_rules (user_id, merchant_key, display_name, category_id, wallet_id)
    values (v_uid, p_merchant_key, coalesce(nullif(trim(p_merchant), ''), p_merchant_key), p_category_id, p_wallet_id)
    on conflict (user_id, merchant_key) do update
    set display_name = excluded.display_name,
        category_id = excluded.category_id,
        wallet_id = excluded.wallet_id,
        confirm_count = public.merchant_rules.confirm_count + 1,
        last_confirmed_at = now();

    update public.drafts
    set status = 'saved',
        rule_touched = true,
        rule_snapshot = jsonb_build_object('merchant_key', p_merchant_key, 'rule', v_old)
    where id = v_draft.id;
  else
    update public.drafts
    set status = 'saved', rule_touched = false, rule_snapshot = null
    where id = v_draft.id;
  end if;

  return v_tx;
end
$$;

-- ─────────────────────────────────────────────────────────────
-- Transfer (+ fee sebagai expense terpisah). Dipakai save_transfer_draft & create_transfer.
-- ─────────────────────────────────────────────────────────────
create function private.insert_transfer(
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_amount bigint,
  p_fee bigint,
  p_fee_category_id uuid,
  p_occurred_at timestamptz,
  p_note text,
  p_source text,
  p_draft public.drafts
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_fee_tx uuid;
  v_tx uuid;
begin
  if coalesce(p_fee, 0) < 0 then
    raise exception 'Fee nggak valid';
  end if;

  if coalesce(p_fee, 0) > 0 then
    if p_fee_category_id is null then
      raise exception 'Pilih pos buat fee';
    end if;
    insert into public.transactions (user_id, type, amount, wallet_id, category_id, merchant, occurred_at, source, source_app)
    values (v_uid, 'expense', p_fee, p_from_wallet_id, p_fee_category_id, 'Biaya transfer', p_occurred_at, p_source, p_draft.source_app)
    returning id into v_fee_tx;
  end if;

  insert into public.transactions (
    user_id, type, amount, from_wallet_id, to_wallet_id, fee_transaction_id, note, occurred_at,
    source, source_app, ref, dedupe_key, draft_id
  )
  values (
    v_uid, 'transfer', p_amount, p_from_wallet_id, p_to_wallet_id, v_fee_tx, nullif(trim(p_note), ''), p_occurred_at,
    p_source, p_draft.source_app, p_draft.ref, p_draft.dedupe_key, p_draft.id
  )
  returning id into v_tx;

  return v_tx;
end
$$;

create function public.save_transfer_draft(
  p_draft_id uuid,
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_amount bigint,
  p_fee bigint,
  p_fee_category_id uuid,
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

  v_tx := private.insert_transfer(
    p_from_wallet_id, p_to_wallet_id, p_amount, p_fee, p_fee_category_id, p_occurred_at, null, 'shortcut', v_draft
  );

  update public.drafts
  set status = 'saved', rule_touched = false, rule_snapshot = null
  where id = v_draft.id;

  return v_tx;
end
$$;

create function public.create_transfer(
  p_from_wallet_id uuid,
  p_to_wallet_id uuid,
  p_amount bigint,
  p_fee bigint,
  p_fee_category_id uuid,
  p_occurred_at timestamptz,
  p_note text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_none public.drafts;
begin
  if auth.uid() is null then
    raise exception 'Belum login';
  end if;
  return private.insert_transfer(
    p_from_wallet_id, p_to_wallet_id, p_amount, p_fee, p_fee_category_id, p_occurred_at, p_note, 'manual', v_none
  );
end
$$;

-- ─────────────────────────────────────────────────────────────
-- Hapus transaksi (+ fee-nya). Dipakai undo_save_draft & delete_transaction.
-- ─────────────────────────────────────────────────────────────
create function private.remove_transaction(p_tx public.transactions)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.transactions where id = p_tx.id;
  if p_tx.fee_transaction_id is not null then
    delete from public.transactions where id = p_tx.fee_transaction_id;
  end if;
end
$$;

create function public.undo_save_draft(p_draft_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_draft public.drafts := private.lock_own_draft(p_draft_id);
  v_tx public.transactions;
  v_key text;
  v_rule jsonb;
begin
  if v_draft.status <> 'saved' then
    raise exception 'Draft ini belum disimpan';
  end if;

  select * into v_tx from public.transactions where draft_id = v_draft.id and user_id = v_uid;
  if v_tx.id is not null then
    perform private.remove_transaction(v_tx);
  end if;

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

create function public.discard_draft(p_draft_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_draft public.drafts := private.lock_own_draft(p_draft_id);
begin
  if v_draft.status <> 'pending' then
    raise exception 'Draft ini udah diproses';
  end if;
  update public.drafts set status = 'discarded' where id = v_draft.id;
end
$$;

create function public.delete_transaction(p_transaction_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tx public.transactions;
begin
  if v_uid is null then
    raise exception 'Belum login';
  end if;

  select * into v_tx from public.transactions where id = p_transaction_id and user_id = v_uid for update;
  if v_tx.id is null then
    raise exception 'Transaksi nggak ketemu';
  end if;
  if exists (select 1 from public.transactions where fee_transaction_id = v_tx.id) then
    raise exception 'Hapus dari transfernya';
  end if;

  perform private.remove_transaction(v_tx);

  -- Struknya boleh ditangkap ulang (PRD bagian 3.6).
  if v_tx.draft_id is not null then
    update public.drafts
    set status = 'discarded', rule_touched = false, rule_snapshot = null
    where id = v_tx.draft_id and user_id = v_uid;
  end if;
end
$$;

-- ─────────────────────────────────────────────────────────────
-- Grant: anon nggak dapat apa-apa.
-- ─────────────────────────────────────────────────────────────
revoke execute on function private.lock_own_draft(uuid) from public, anon;
revoke execute on function private.insert_transfer(uuid, uuid, bigint, bigint, uuid, timestamptz, text, text, public.drafts) from public, anon;
revoke execute on function private.remove_transaction(public.transactions) from public, anon;
grant execute on function private.lock_own_draft(uuid) to authenticated;
grant execute on function private.insert_transfer(uuid, uuid, bigint, bigint, uuid, timestamptz, text, text, public.drafts) to authenticated;
grant execute on function private.remove_transaction(public.transactions) to authenticated;

revoke execute on function public.save_draft(uuid, bigint, uuid, uuid, timestamptz, text, text, boolean) from public, anon;
revoke execute on function public.save_transfer_draft(uuid, uuid, uuid, bigint, bigint, uuid, timestamptz) from public, anon;
revoke execute on function public.create_transfer(uuid, uuid, bigint, bigint, uuid, timestamptz, text) from public, anon;
revoke execute on function public.undo_save_draft(uuid) from public, anon;
revoke execute on function public.discard_draft(uuid) from public, anon;
revoke execute on function public.delete_transaction(uuid) from public, anon;

grant execute on function public.save_draft(uuid, bigint, uuid, uuid, timestamptz, text, text, boolean) to authenticated;
grant execute on function public.save_transfer_draft(uuid, uuid, uuid, bigint, bigint, uuid, timestamptz) to authenticated;
grant execute on function public.create_transfer(uuid, uuid, bigint, bigint, uuid, timestamptz, text) to authenticated;
grant execute on function public.undo_save_draft(uuid) to authenticated;
grant execute on function public.discard_draft(uuid) to authenticated;
grant execute on function public.delete_transaction(uuid) to authenticated;
