import '@tanstack/react-start/server-only'
import { timingSafeEqual } from 'node:crypto'
import { runDailyPush } from './run-daily-push'

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/**
 * `GET /api/cron/daily` (PRD bagian 7.2). Vercel Cron mengirim `Authorization: Bearer
 * ${CRON_SECRET}` otomatis. Respons & log cuma berisi angka, tanpa user_id atau isi data.
 */
export async function handleDailyCron(request: Request): Promise<Response> {
  if (!isAuthorized(request)) return new Response('Unauthorized', { status: 401 })
  try {
    const summary = await runDailyPush()
    console.info('[cron/daily]', JSON.stringify(summary))
    return Response.json(summary, { headers: { 'cache-control': 'no-store' } })
  } catch (error) {
    console.error('[cron/daily] gagal:', error instanceof Error ? error.message : 'unknown')
    return Response.json({ error: 'failed' }, { status: 500, headers: { 'cache-control': 'no-store' } })
  }
}
