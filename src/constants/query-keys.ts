export const queryKeys = {
  session: ['session'],
  cycle: (jakartaToday: string) => ['cycle', jakartaToday] as const,
  masterData: (type: string) => ['master-data', type] as const,
  home: (cycleId: string) => ['home', cycleId] as const,
  review: (draftId: string) => ['review', draftId] as const,
  transactions: (walletId: string | null, type: string | null, since: string | null) =>
    ['transactions', walletId, type, since] as const,
  transaction: (id: string) => ['transaction', id] as const,
  budget: (cycleId: string) => ['budget', cycleId] as const,
  wallet: (walletId: string, cycleId: string) => ['wallet', walletId, cycleId] as const,
  budgetCategory: (cycleId: string, categoryId: string) => ['budget', cycleId, categoryId] as const,
  reconciliations: (walletId: string) => ['reconciliations', walletId] as const,
} as const

/** Key yang berubah tiap ada transaksi/draft. Di-invalidate setelah simpan, urungkan, hapus. */
export const MONEY_QUERY_ROOTS = ['home', 'review', 'transactions', 'transaction', 'budget', 'wallet', 'reconciliations'] as const
