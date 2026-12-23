import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { InstallPlatform } from '@/hooks/use-install-platform'
import { WelcomeShell } from './welcome-shell'

/** Platform yang dapat panduan pasang (Home Screen & desktop langsung ke Masuk). */
export type InstallGuidePlatform = Exclude<InstallPlatform, 'standalone' | 'desktop'>

type Guide = {
  title: string
  description: string
  steps: { title: string; detail: string }[]
}

const DESCRIPTION =
  'Catat dipakai kayak aplikasi biasa: dibuka dari ikon dan tampil layar penuh. Login-nya nanti di sana, cukup sekali.'

const OPEN_FROM_ICON = {
  title: 'Buka Catat dari Home Screen',
  detail: 'Lanjut login dan setup dari ikon itu, bukan dari tab ini.',
}

const GUIDES: Record<InstallGuidePlatform, Guide> = {
  'ios-safari': {
    title: 'Pasang Catat di Home Screen',
    description: DESCRIPTION,
    steps: [
      { title: 'Tap tombol Bagikan', detail: 'Ada di bar bawah Safari, ikon kotak dengan panah ke atas.' },
      { title: 'Pilih “Tambah ke Layar Utama”', detail: 'Kalau belum kelihatan, geser daftarnya ke bawah.' },
      OPEN_FROM_ICON,
    ],
  },
  'ios-other': {
    title: 'Pasang Catat di Home Screen',
    description: DESCRIPTION,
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
    title: 'Buka di browser dulu',
    description:
      'Catat lagi dibuka dari dalam aplikasi lain. Dari sini belum bisa dipasang, dan login Google biasanya diblokir.',
    steps: [
      { title: 'Tap menu di pojok layar', detail: 'Biasanya ikon titik tiga atau ikon kompas.' },
      { title: 'Pilih “Buka di Safari” atau “Buka di browser”', detail: 'Di Android biasanya “Buka di Chrome”.' },
      { title: 'Pasang dari sana', detail: 'Panduannya muncul lagi di halaman yang sama.' },
    ],
  },
  android: {
    title: 'Pasang Catat di layar utama',
    description: DESCRIPTION,
    steps: [
      { title: 'Tap menu ⋮', detail: 'Ada di kanan atas Chrome.' },
      { title: 'Pilih “Tambahkan ke layar utama”', detail: 'Di beberapa HP tulisannya “Instal aplikasi”.' },
      OPEN_FROM_ICON,
    ],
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
      className="flex h-13 cursor-pointer items-center justify-center rounded-[14px] bg-surface text-base font-bold text-foreground"
    >
      {copied ? 'Alamat disalin' : 'Salin alamat Catat'}
    </button>
  )
}

/**
 * Langkah 1 sebelum login: pasang ke Home Screen. Sesi browser nggak kebawa ke app yang
 * dipasang, jadi login di sini dulu = login dua kali. "Lanjut di browser" tetap ada (soft gate).
 */
export function InstallScreen({ platform }: { platform: InstallGuidePlatform }) {
  const guide = GUIDES[platform]

  return (
    <WelcomeShell
      step={1}
      footer={
        platform === 'in-app' ? (
          <CopyLinkButton />
        ) : (
          <Link
            to="/sign-in"
            search={{ browser: true }}
            className="flex min-h-11 items-center justify-center text-sm font-bold text-on-brand/80 underline underline-offset-4"
          >
            Nanti aja, lanjut di browser
          </Link>
        )
      }
    >
      <div className="flex flex-col gap-1.5">
        <h1 className="text-3xl leading-tight font-extrabold tracking-display">{guide.title}</h1>
        <p className="text-base leading-normal font-medium text-on-brand/85">{guide.description}</p>
      </div>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {guide.steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 rounded-xl bg-surface p-4 text-foreground">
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
    </WelcomeShell>
  )
}
