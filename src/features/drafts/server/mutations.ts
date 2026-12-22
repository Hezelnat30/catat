import { toMerchantKey } from '@/features/capture/parsers'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { assertAmount, assertId, assertIso, cleanText } from '@/lib/validate'
import { createServerFn } from '@tanstack/react-start'


export type SaveDraftInput = {
  draftId: string
  amount: number
  categoryId: string
  walletId: string
  occurredAt: string
  merchant: string
  note: string
  remember: boolean
}

/** Draft pengeluaran → transaksi (RPC `save_draft`). Kunci merchant dihitung di server. */
export const saveDraft = createServerFn({ method: 'POST' })
  .validator((input: SaveDraftInput): SaveDraftInput => ({
    draftId: assertId(input.draftId, 'Draft'),
    amount: assertAmount(input.amount),
    categoryId: assertId(input.categoryId, 'Pos'),
    walletId: assertId(input.walletId, 'Rekening'),
    occurredAt: assertIso(input.occurredAt),
    merchant: cleanText(input.merchant),
    note: cleanText(input.note, 240),
    remember: input.remember === true,
  }))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('save_draft_with_note', {
      p_draft_id: data.draftId,
      p_amount: data.amount,
      p_category_id: data.categoryId,
      p_wallet_id: data.walletId,
      p_occurred_at: data.occurredAt,
      p_merchant: data.merchant,
      p_merchant_key: data.merchant ? toMerchantKey(data.merchant) : '',
      p_remember: data.remember,
      p_note: data.note,
    })
    if (error) throw new Error(error.message)
  })

export type SaveTransferDraftInput = {
  draftId: string
  fromWalletId: string
  toWalletId: string
  amount: number
  occurredAt: string
  note: string
}

/** Draft transfer → satu baris transfer (RPC `save_transfer_draft_with_note`). Fee dicatat manual. */
export const saveTransferDraft = createServerFn({ method: 'POST' })
  .validator((input: SaveTransferDraftInput): SaveTransferDraftInput => {
    const fromWalletId = assertId(input.fromWalletId, 'Rekening asal')
    const toWalletId = assertId(input.toWalletId, 'Rekening tujuan')
    if (fromWalletId === toWalletId) throw new Error('Rekening asal dan tujuan sama')
    return {
      draftId: assertId(input.draftId, 'Draft'),
      fromWalletId,
      toWalletId,
      amount: assertAmount(input.amount),
      occurredAt: assertIso(input.occurredAt),
      note: cleanText(input.note, 240),
    }
  })
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('save_transfer_draft_with_note', {
      p_draft_id: data.draftId,
      p_from_wallet_id: data.fromWalletId,
      p_to_wallet_id: data.toWalletId,
      p_amount: data.amount,
      p_occurred_at: data.occurredAt,
      p_note: data.note,
    })
    if (error) throw new Error(error.message)
  })

export const discardDraft = createServerFn({ method: 'POST' })
  .validator((draftId: string) => assertId(draftId, 'Draft'))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('discard_draft', { p_draft_id: data })
    if (error) throw new Error(error.message)
  })

export const undoSaveDraft = createServerFn({ method: 'POST' })
  .validator((draftId: string) => assertId(draftId, 'Draft'))
  .handler(async ({ data }) => {
    const { error } = await getSupabaseServerClient().rpc('undo_save_draft', { p_draft_id: data })
    if (error) throw new Error(error.message)
  })
