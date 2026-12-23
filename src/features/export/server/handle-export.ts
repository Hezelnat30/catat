import '@tanstack/react-start/server-only'
import { getSupabaseServerClient } from '@/integrations/supabase/server'
import { toJakartaDate } from '@/lib/date'
import { assertId } from '@/lib/validate'
import { type CsvRow, toCsv } from '../csv'

const PAGE_SIZE = 1000
const MAX_ROWS = 20_000

const TYPE_LABEL: Record<string, string> = {
  expense: 'Pengeluaran',
  income: 'Pemasukan',
  transfer: 'Transfer',
  adjustment: 'Penyesuaian',
}

type TransactionRow = {
  occurred_at: string
  type: string
  amount: number
  category_id: string | null
  wallet_id: string | null
  from_wallet_id: string | null
  to_wallet_id: string | null
  direction: string | null
  merchant: string | null
  note: string | null
  ref: string | null
}

function text(status: number, body: string, headers: Headers): Response {
  headers.set('Content-Type', 'text/plain; charset=utf-8')
  headers.set('Cache-Control', 'no-store')
  return new Response(body, { status, headers })
}

/**
 * Dari/Ke per tipe (PRD F8.2): pengeluaran Dari = rekening; pemasukan Ke = rekening;
 * transfer asal → tujuan; penyesuaian keluar → Dari, masuk → Ke.
 */
function toFromTo(row: TransactionRow, walletName: (id: string | null) => string): { from: string; to: string } {
  switch (row.type) {
    case 'income':
      return { from: '', to: walletName(row.wallet_id) }
    case 'transfer':
      return { from: walletName(row.from_wallet_id), to: walletName(row.to_wallet_id) }
    case 'adjustment':
      return row.direction === 'in' ? { from: '', to: walletName(row.wallet_id) } : { from: walletName(row.wallet_id), to: '' }
    default:
      return { from: walletName(row.wallet_id), to: '' }
  }
}

/**
 * GET /api/export?cycle=<id>: transaksi satu siklus sebagai CSV. Sesi dari cookie, semua query
 * lewat client user (RLS), jadi siklus/transaksi user lain nggak mungkin ikut walau id-nya ditebak.
 */
export async function handleExport(request: Request): Promise<Response> {
  const headers = new Headers()
  const supabase = getSupabaseServerClient(headers)

  const { data: claims } = await supabase.auth.getClaims()
  if (!claims) return text(401, 'Belum login', headers)

  let cycleId: string
  try {
    cycleId = assertId(new URL(request.url).searchParams.get('cycle'), 'Siklus')
  } catch {
    return text(400, 'Siklus nggak valid', headers)
  }

  const { data: cycle, error: cycleError } = await supabase
    .from('cycles')
    .select('starts_on, ends_on')
    .eq('id', cycleId)
    .maybeSingle()
  if (cycleError) return text(500, 'Gagal membaca siklus', headers)
  if (!cycle) return text(404, 'Siklus nggak ketemu', headers)

  const [categories, wallets] = await Promise.all([
    supabase.from('categories').select('id, name'),
    supabase.from('wallets').select('id, name'),
  ])
  if (categories.error || wallets.error) return text(500, 'Gagal membaca data', headers)

  // PostgREST membatasi 1000 baris per request: ambil per halaman.
  const transactions: TransactionRow[] = []
  for (let from = 0; from < MAX_ROWS; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('transactions')
      .select('occurred_at, type, amount, category_id, wallet_id, from_wallet_id, to_wallet_id, direction, merchant, note, ref')
      .gte('occurred_at', `${cycle.starts_on}T00:00:00+07:00`)
      .lt('occurred_at', `${cycle.ends_on}T00:00:00+07:00`)
      .order('occurred_at')
      .order('id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) return text(500, 'Gagal membaca transaksi', headers)
    transactions.push(...data)
    if (data.length < PAGE_SIZE) break
  }

  const categoryName = new Map(categories.data.map((c) => [c.id, c.name]))
  const walletNames = new Map(wallets.data.map((w) => [w.id, w.name]))
  const walletName = (id: string | null) => (id ? (walletNames.get(id) ?? '') : '')

  const rows: CsvRow[] = transactions.map((row) => {
    const { from, to } = toFromTo(row, walletName)
    return {
      Tanggal: toJakartaDate(new Date(row.occurred_at)),
      Tipe: TYPE_LABEL[row.type] ?? row.type,
      Nominal: row.amount,
      Pos: row.category_id ? (categoryName.get(row.category_id) ?? '') : '',
      Dari: from,
      Ke: to,
      Merchant: row.merchant ?? '',
      Catatan: row.note ?? '',
      Ref: row.ref ?? '',
    }
  })

  headers.set('Content-Type', 'text/csv; charset=utf-8')
  headers.set('Content-Disposition', `attachment; filename="catat-${cycle.starts_on}.csv"`)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(toCsv(rows), { status: 200, headers })
}
