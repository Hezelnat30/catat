export const queryKeys = {
  session: ['session'],
  cycle: (jakartaToday: string) => ['cycle', jakartaToday] as const,
} as const
