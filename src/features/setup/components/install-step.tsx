import { SignOutButton } from '@/features/auth'
import { type InstallPlatform, useInstallPlatform } from '@/hooks/use-install-platform'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { SETUP_PATHS } from '../constants'
import { SetupPrimaryButton, SetupShell } from './setup-shell'

type Guide = {
  title: string
  description: string
  steps: { title: string; detail: string }[]
}

const OPEN_FROM_ICON = {
  title: 'Buka Catat dari Home Screen',
  detail: 'Login Google sekali lagi di sana. Setup lanjut dari langkah ini.',
}

const GUIDES: Record<Exclude<InstallPlatform, 'standalone'>, Guide> = {
  'ios-safari': {
    title: 'Pasang Catat di Home Screen',
    description:
      'Catat dipakai kayak aplikasi biasa: dibuka dari ikon, tampil layar penuh, dan nggak perlu login ulang tiap kali.',
    steps: [
      { title: 'Tap tombol Bagikan', detail: 'Ada di bar bawah Safari, ikon kotak dengan panah ke atas.' },
      { title: 'Pilih “Tambah ke Layar Utama”', detail: 'Kalau belum kelihatan, geser daftarnya ke bawah.' },
      OPEN_FROM_ICON,
    ],
  },
  'ios-other': {
    title: 'Pasang Catat di Home Screen',
    description:
      'Catat dipakai kayak aplikasi biasa: dibuka dari ikon, tampil layar penuh, dan nggak perlu login ulang tiap kali.',
    steps: [
      {
        title: 'Tap tombol Bagikan',
        detail: 'Di Chrome ada di ujung kanan kolom alamat. Di browser lain biasanya ada di menu.',
      },
      {
        title: 'Pilih “Tambah ke Layar Utama”',
        detail: 'Kalau pilihannya nggak ada, buka alamat ini di Safari lalu ulangi dari sana.',
      },
      OPEN_FROM_ICON,
    ],
  },
  'in-app': {
    title: 'Buka di Safari dulu',
    description: 'Catat lagi dibuka dari dalam aplikasi lain, dan dari sini belum bisa dipasang ke Home Screen.',
    steps: [
      { title: 'Tap menu di pojok layar', detail: 'Biasanya ikon titik tiga atau ikon kompas.' },
      { title: 'Pilih “Buka di Safari”', detail: 'Bisa juga tertulis “Buka di browser”.' },
      { title: 'Pasang dari Safari', detail: 'Nanti ada panduannya lagi di halaman yang sama.' },
    ],
  },
  android: {
    title: 'Pasang Catat di layar utama',
    description:
      'Catat dipakai kayak aplikasi biasa: dibuka dari ikon, tampil layar penuh, dan nggak perlu login ulang tiap kali.',
    steps: [
      { title: 'Tap menu ⋮', detail: 'Ada di kanan atas Chrome.' },
      {
        title: 'Pilih “Tambahkan ke layar utama”',
        detail: 'Di beberapa HP tulisannya “Instal aplikasi”.',
      },
      OPEN_FROM_ICON,
    ],
  },
  desktop: {
    title: 'Catat paling pas di iPhone',
    description:
      'Pencatatan otomatis pakai Back Tap, dan itu cuma ada di iPhone. Buka alamat ini dari Safari di iPhone buat memasangnya ke Home Screen.',
    steps: [],
  },
}

function CopyLinkButton() {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    await navigator.clipboard.writeText(window.location.origin)
    setCopied(true)
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="flex h-11 cursor-pointer items-center justify-center rounded-lg border border-input bg-surface text-sm font-bold"
    >
      {copied ? 'Alamat disalin' : 'Salin alamat Catat'}
    </button>
  )
}

/**
 * Langkah 0: pasang Catat sebagai PWA, panduannya menyesuaikan browser. Nggak disimpan ke DB.
 * Sesi browser nggak kebawa ke PWA, jadi setelah dipasang user login ulang dan mendarat di
 * sini lagi dalam mode standalone.
 */
export function InstallStep() {
  const navigate = useNavigate()
  const platform = useInstallPlatform()

  function goNext() {
    navigate({ to: SETUP_PATHS.rekening })
  }

  if (platform === 'standalone') {
    return (
      <SetupShell
        step="pasang"
        title="Catat udah di Home Screen"
        description="Mulai sekarang buka Catat dari ikonnya aja. Berikutnya kita isi beberapa data awal, sekitar 3 menit."
        footer={
          <>
            <SignOutButton label="Kembali ke login" variant="outline" />
            <SetupPrimaryButton type="button" onClick={goNext}>
              Mulai setup
            </SetupPrimaryButton>
          </>
        }
      >
        {null}
      </SetupShell>
    )
  }

  // Sebelum hydrate platform belum diketahui: pakai panduan Safari (kasus paling umum).
  const guide = GUIDES[platform ?? 'ios-safari']

  return (
    <SetupShell
      step="pasang"
      title={guide.title}
      description={guide.description}
      footer={
        <>
          <SignOutButton label="Kembali ke login" variant="outline" />
          <button
            type="button"
            onClick={goNext}
            className="flex min-h-11 cursor-pointer items-center justify-center text-sm font-bold text-muted-foreground"
          >
            Nanti aja, lanjut di sini
          </button>
        </>
      }
    >
      {guide.steps.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {guide.steps.map((step, i) => (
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
      )}
      {(platform === 'in-app' || platform === 'desktop') && <CopyLinkButton />}
    </SetupShell>
  )
}
