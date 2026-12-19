import '@tanstack/react-start/server-only'
import type { getSupabaseAdminClient } from '@/integrations/supabase/admin'
import { toMerchantKey } from '../parsers'
import type { ParsedReceipt } from '../types'

type AdminClient = ReturnType<typeof getSupabaseAdminClient>

export type Suggestion = {
  receipt: ParsedReceipt // kind bisa berubah: transfer ke rekening orang lain = expense
  categoryId: string | null
  categoryName: string | null
  walletId: string | null
}

// Urutan saran pos (PRD bagian 3.7): ingatan merchant → kata kunci → kategori bawaan app.
const KEYWORD_CATEGORIES: [RegExp, string][] = [
  [/LAUNDRY/, 'laundry'],
  [/PERTAMINA|SHELL/, 'transport'],
  [/\bPLN\b/, 'listrik'],
]
const APP_CATEGORIES: Record<string, string> = { 'makanan & minuman': 'makan' }
/**
 * Nama bank tujuan di struk → kode bank (`banks.code`). Dipakai buat menebak transfer ke
 * rekening sendiri tanpa menanyakan nomor rekening. Cuma saran: transfer ke rekening blu orang
 * lain ikut ketebak transfer, dan dikoreksi di Review draft.
 */
const BENEFICIARY_BANK_CODES: [RegExp, string][] = [
  [/\bBLU\b/i, 'blu'],
  [/^(BCA|BANK CENTRAL ASIA)$/i, 'bca'],
]

/** Nama bank tujuan di struk → kode bank, atau `undefined` kalau nggak dikenal. */
export function toBeneficiaryBankCode(toBank: string | null | undefined): string | undefined {
  return toBank ? BENEFICIARY_BANK_CODES.find(([pattern]) => pattern.test(toBank.trim()))?.[1] : undefined
}

/** App sumber struk → kode bank rekening sumber. */
const SOURCE_BANK_CODES: Record<ParsedReceipt['sourceApp'], string | null> = {
  mybca: 'bca',
  blu: 'blu',
  unknown: null,
}

/** Lookup data user di luar parser: saran pos, rekening sumber, dan apakah transfer ke rekening sendiri. */
export async function suggestForReceipt(
  supabase: AdminClient,
  userId: string,
  receipt: ParsedReceipt,
): Promise<Suggestion> {
  const merchantKey = receipt.merchant ? toMerchantKey(receipt.merchant) : null

  const [wallets, categories, rule] = await Promise.all([
    supabase.from('wallets').select('id, bank_code, last4').eq('user_id', userId).is('archived_at', null),
    supabase.from('categories').select('id, name').eq('user_id', userId).is('archived_at', null),
    merchantKey
      ? supabase
          .from('merchant_rules')
          .select('category_id, wallet_id')
          .eq('user_id', userId)
          .eq('merchant_key', merchantKey)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (wallets.error) throw wallets.error
  if (categories.error) throw categories.error
  if (rule.error) throw rule.error

  const ruleCategoryId = rule.data?.category_id
  const categoryByName = (name: string) => categories.data.find((c) => c.name.toLowerCase() === name)

  // Transfer ke rekening sendiri (PRD bagian 8.3): 4 digit cocok (kalau user pernah isi),
  // atau bank tujuan cocok dengan salah satu rekening user, selain rekening sumbernya.
  const { toLast4, toBank } = receipt.transfer ?? { toLast4: null, toBank: null }
  const toBankCode = toBeneficiaryBankCode(toBank)
  const sourceBankCode = SOURCE_BANK_CODES[receipt.sourceApp]
  const isOwnTransfer =
    receipt.kind === 'transfer' &&
    wallets.data.some(
      (w) =>
        (toLast4 && w.last4 === toLast4) ||
        (toBankCode && toBankCode !== sourceBankCode && w.bank_code === toBankCode),
    )
  const finalReceipt: ParsedReceipt =
    receipt.kind === 'transfer' && !isOwnTransfer ? { ...receipt, kind: 'expense' } : receipt

  const keywordName = merchantKey ? KEYWORD_CATEGORIES.find(([pattern]) => pattern.test(merchantKey))?.[1] : undefined
  const appName = receipt.appCategory ? APP_CATEGORIES[receipt.appCategory.toLowerCase()] : undefined
  const category =
    finalReceipt.kind === 'transfer'
      ? undefined
      : categories.data.find((c) => c.id === ruleCategoryId) ??
        (keywordName ? categoryByName(keywordName) : undefined) ??
        (appName ? categoryByName(appName) : undefined)

  const walletId =
    rule.data?.wallet_id ??
    (sourceBankCode ? wallets.data.find((w) => w.bank_code === sourceBankCode)?.id : undefined) ??
    null

  return {
    receipt: finalReceipt,
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? null,
    walletId,
  }
}
