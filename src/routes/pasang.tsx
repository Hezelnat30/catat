import { createFileRoute, Link } from '@tanstack/react-router'

const STEPS = [
  { title: 'Tap tombol Bagikan', detail: 'Ikon kotak dengan panah ke atas, di bar bawah Safari.' },
  { title: 'Pilih “Tambah ke Layar Utama”', detail: 'Geser daftar ke bawah kalau belum kelihatan.' },
  { title: 'Buka Catat dari ikonnya', detail: 'Login Google sekali lagi di sana. Sesi di tab Safari ini nggak kebawa.' },
]

/** `/pasang` (PRD bagian 9.3): panduan Add to Home Screen buat yang buka dari Safari biasa. */
export const Route = createFileRoute('/pasang')({
  component: PasangPage,
})

function PasangPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-5 pt-[calc(env(safe-area-inset-top)+32px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <h1 className="text-2xl font-extrabold tracking-[-0.02em]">Pasang Catat ke Home Screen</h1>
      <p className="text-sm leading-normal text-muted-foreground">
        Catat jalan sebagai app dari Home Screen: login nempel, layar penuh, dan notifikasi bisa nyala.
      </p>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex gap-3 rounded-xl border border-border bg-surface p-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-brand">
              {i + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <strong className="text-base">{step.title}</strong>
              <span className="text-sm text-muted-foreground">{step.detail}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link to="/masuk" className="mt-auto flex min-h-11 items-center justify-center text-sm font-bold text-muted-foreground">
        Lanjut di Safari aja
      </Link>
    </div>
  )
}
