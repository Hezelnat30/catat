import { useNavigate } from '@tanstack/react-router'
import { useStandalone } from '@/hooks/use-ios-safari-tab'
import { SETUP_PATHS } from '../constants'
import { SetupPrimaryButton, SetupShell } from './setup-shell'

const STEPS = [
  { title: 'Tap tombol Bagikan', detail: 'Ada di bar bawah Safari, ikon kotak dengan panah ke atas.' },
  { title: 'Pilih “Tambah ke Layar Utama”', detail: 'Kalau belum kelihatan, geser daftarnya ke bawah.' },
  {
    title: 'Buka Catat dari Home Screen',
    detail: 'Login Google sekali lagi di sana. Setup lanjut dari langkah ini.',
  },
]

/**
 * Langkah 0: pasang Catat sebagai PWA. Nggak disimpan ke DB. Sesi Safari nggak kebawa ke
 * PWA, jadi setelah dipasang user login ulang dan mendarat di sini lagi dalam mode standalone.
 */
export function InstallStep() {
  const navigate = useNavigate()
  const standalone = useStandalone()

  function goNext() {
    navigate({ to: SETUP_PATHS.rekening })
  }

  if (standalone) {
    return (
      <SetupShell
        step="pasang"
        title="Catat udah di Home Screen"
        description="Mulai sekarang buka Catat dari ikonnya aja. Berikutnya kita isi beberapa data awal, sekitar 3 menit."
        footer={
          <SetupPrimaryButton type="button" onClick={goNext}>
            Mulai setup
          </SetupPrimaryButton>
        }
      >
        {null}
      </SetupShell>
    )
  }

  return (
    <SetupShell
      step="pasang"
      title="Pasang Catat di Home Screen"
      description="Catat dipakai kayak aplikasi biasa: dibuka dari ikon, tampil layar penuh, dan nggak perlu login ulang tiap kali."
      footer={
        <button
          type="button"
          onClick={goNext}
          className="flex min-h-11 cursor-pointer items-center justify-center text-sm font-bold text-muted-foreground"
        >
          Nanti aja, lanjut di sini
        </button>
      }
    >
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
      <p className="text-sm leading-normal text-muted-foreground">
        Pakai Android? Buka menu ⋮ di Chrome, lalu pilih “Tambahkan ke layar utama”.
      </p>
    </SetupShell>
  )
}
