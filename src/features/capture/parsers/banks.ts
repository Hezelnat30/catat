/**
 * Nama bank di struk → kode bank (`banks.code`). Urutan penting: blu dicek sebelum BCA karena
 * namanya "BLU BY BCA DIGITAL". Bank yang namanya mirip tapi beda (BCA Syariah, Mandiri Taspen) dikecualikan.
 */
const BANK_NAMES: [RegExp, string][] = [
  [/\bBLU\b|\bBCA DIGITAL\b/i, 'blu'],
  [/\bBCA\b(?!\s+SYARIAH)|\bBANK CENTRAL ASIA\b/i, 'bca'],
  [/\bMANDIRI\b(?!\s+TASPEN)/i, 'mandiri'],
  [/\bBRI\b|\bBANK RAKYAT INDONESIA\b/i, 'bri'],
  [/\bBNI\b|\bBANK NEGARA INDONESIA\b/i, 'bni'],
  [/\bBSI\b|\bBANK SYARIAH INDONESIA\b/i, 'bsi'],
  [/\bCIMB\b/i, 'cimb-niaga'],
  [/\bPERMATA\b/i, 'permata'],
  [/\bDANAMON\b/i, 'danamon'],
  [/\bBTN\b|\bBANK TABUNGAN NEGARA\b/i, 'btn'],
  [/\bJAGO\b/i, 'jago'],
  [/\bSEA\s?BANK\b/i, 'seabank'],
  [/\bJENIUS\b|\bBTPN\b(?!\s+SYARIAH)|\bSMBC INDONESIA\b/i, 'jenius'],
  [/\bNEO\s?(?:BANK|COMMERCE)\b|\bBANK NEO\b/i, 'bank-neo'],
  [/\bALLO\s?BANK\b/i, 'allo-bank'],
  [/\bSUPERBANK\b/i, 'superbank'],
  [/\bKROM\b/i, 'krom'],
]

/** Kode bank dari teks nama bank, atau `undefined` kalau nggak dikenal. */
export function findBankCode(text: string): string | undefined {
  return BANK_NAMES.find(([pattern]) => pattern.test(text))?.[1]
}
