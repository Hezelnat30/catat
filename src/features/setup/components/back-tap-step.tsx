import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { SETUP_PATHS } from '../constants'
import { advanceSetupStep } from '../server/save-setup'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const STEPS = [
  'Pengaturan',
  'Aksesibilitas',
  'Sentuh',
  'Ketuk Belakang (paling bawah)',
  'Ketuk Dua Kali atau Ketuk Tiga Kali',
  'Gulir ke Pintasan / Shortcuts',
]

/** Langkah 5: panduan statis Back Tap. Web app nggak bisa membuka halaman Pengaturan iPhone. */
export function BackTapStep() {
  const navigate = useNavigate()
  const next = useMutation({
    mutationFn: () => advanceSetupStep({ data: 'tes' }),
    onSuccess: () => navigate({ to: SETUP_PATHS.tes }),
  })

  return (
    <SetupShell
      step="back-tap"
      title="Aktifkan Back Tap"
      description="Biar ketuk dua kali di punggung iPhone langsung jalanin “Catat”. Ini diatur sendiri di Pengaturan iPhone, app nggak bisa nyalain otomatis."
      footer={
        <>
          <FormError error={next.error} />
          <SetupPrimaryButton type="button" onClick={() => next.mutate()} pending={next.isPending}>
            Udah, coba sekarang
          </SetupPrimaryButton>
        </>
      }
    >
      <ol className="m-0 flex list-none flex-col rounded-xl border border-border bg-surface p-0">
        {STEPS.map((step, i) => (
          <li
            key={step}
            className={`flex min-h-12 items-center gap-3 border-b border-border px-4 text-base ${i === STEPS.length - 1 ? 'whitespace-nowrap' : ''}`}
          >
            <span className="w-5 text-xs font-bold text-muted-foreground">{i + 1}</span>
            {step}
          </li>
        ))}
        <li className="flex min-h-12 items-center gap-3 px-4 text-base font-bold">
          <span className="w-5 text-xs font-bold">{STEPS.length + 1}</span>
          Ketuk “Catat” sampai ada centang
        </li>
      </ol>
      <p className="text-xs leading-normal text-muted-foreground">
        Pilih salah satu, terserah. Ketuk Tiga Kali lebih jarang kepicu nggak sengaja. Butuh iPhone 8 ke atas.
      </p>
    </SetupShell>
  )
}
