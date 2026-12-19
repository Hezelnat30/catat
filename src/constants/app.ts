export const APP_NAME = 'Catat'

/** /api/capture: maksimal request per token dalam jendela waktu (PRD bagian 7.1). */
export const CAPTURE_RATE_LIMIT = 30
export const CAPTURE_RATE_WINDOW_SECONDS = 60
export const CAPTURE_TEXT_MAX_LENGTH = 8000

/**
 * Tebakan biaya admin transfer myBCA ke bank lain (BI-FAST). Struk nggak menyebut fee,
 * jadi ini cuma saran yang tetap bisa diedit di Review (PRD bagian 8.3).
 */
export const BI_FAST_FEE = 2500

/** Nama Shortcut iOS. Harus sama persis dengan nama di app Shortcuts, dipakai `run-shortcut`. */
export const SHORTCUT_NAME = 'Catat'
