import { createServerFn } from '@tanstack/react-start'
import type { ParsedReceipt } from '@/features/capture/types'
import { toBeneficiaryBankCode } from '@/features/capture/server/suggest'
import type { ReviewData } from '@/features/transactions/types'
import { getSupabaseServerClient } from '@/integrations/supabase/server'

/** Draft + konteks review: urutan draft pending dan tebakan rekening tujuan transfer. */
export const getReviewData = createServerFn({ method: 'GET' })
  .validator((draftId: string): string => {
    if (typeof draftId !== 'string' || !draftId) throw new Error('Draft nggak valid')
    return draftId
  })
  .handler(async ({ data: draftId }): Promise<ReviewData> => {
    const supabase = getSupabaseServerClient()
    const [draft, pending] = await Promise.all([
      supabase
        .from('drafts')
        .select('id, raw_text, parse_status, parsed, suggested_category_id, suggested_wallet_id, ref, received_at, status')
        .eq('id', draftId)
        .maybeSingle(),
      supabase.from('drafts').select('id').eq('status', 'pending').order('received_at'),
    ])
    if (draft.error) throw new Error(draft.error.message)
    if (pending.error) throw new Error(pending.error.message)
    if (!draft.data) throw new Error('Draft nggak ketemu')

    const parsed = draft.data.parsed && typeof draft.data.parsed === 'object' ? (draft.data.parsed as ParsedReceipt) : null

    let suggestedToWalletId: string | null = null
    const toBankCode = toBeneficiaryBankCode(parsed?.transfer?.toBank)
    if (toBankCode) {
      const { data } = await supabase
        .from('wallets')
        .select('id')
        .eq('bank_code', toBankCode)
        .is('archived_at', null)
        .neq('id', draft.data.suggested_wallet_id ?? '00000000-0000-0000-0000-000000000000')
        .limit(1)
        .maybeSingle()
      suggestedToWalletId = data?.id ?? null
    }

    const status = draft.data.status
    return {
      draft: {
        id: draft.data.id,
        rawText: draft.data.raw_text,
        parseStatus: draft.data.parse_status === 'ok' || draft.data.parse_status === 'partial' ? draft.data.parse_status : 'failed',
        parsed,
        suggestedCategoryId: draft.data.suggested_category_id,
        suggestedWalletId: draft.data.suggested_wallet_id,
        ref: draft.data.ref,
        receivedAt: draft.data.received_at,
        status: status === 'saved' || status === 'discarded' ? status : 'pending',
      },
      pendingIds: (pending.data ?? []).map((d) => d.id),
      suggestedToWalletId,
    }
  })
