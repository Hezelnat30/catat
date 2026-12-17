import { createFileRoute } from '@tanstack/react-router'

// Placeholder supaya tab bottom nav nggak 404. Halaman lengkap dibangun di F5.
export const Route = createFileRoute('/_app/transaksi')({ component: Page })

function Page() {
  return (
    <div className="py-8">
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Transaksi</h1>
      <p className="mt-2 text-sm text-muted-foreground">Halaman ini dibangun di F5.</p>
    </div>
  )
}
