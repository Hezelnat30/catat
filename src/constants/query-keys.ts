export const queryKeys = {
  session: ['session'],
  cycle: (jakartaToday: string) => ['cycle', jakartaToday] as const,
  masterData: (type: string) => ['master-data', type] as const,
} as const
