import { icons } from '@/constants/icons'
import { sessionQueryOptions } from '@/features/auth'
import { cn } from '@/lib/cn'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { getSetupTestStatus } from '../server/get-test-status'
import { completeSetup } from '../server/save-setup'
import { FormError, SetupPrimaryButton, SetupShell } from './setup-shell'

const CheckIcon = icons.success

const jakartaTime = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })

function CheckRow({ done, title, detail }: { done: boolean; title: string; detail: string }) {
  return (
    <li className="flex items-center gap-3 text-sm">
      <span
        aria-hidden
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full',
          done ? 'bg-success text-on-brand' : 'border-2 border-input',
        )}
      >
        {done && <CheckIcon size={14} stroke={3} />}
      </span>
      <span>
        <strong>{title}</strong> · {detail}
      </span>
      <span className="sr-only">{done ? 'selesai' : 'belum'}</span>
    </li>
  )
}

/** Langkah 6: tunggu Back Tap pertama (polling), lalu selesai → Beranda. */
export function TestStep() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // Waktu layar dibuka: capture sebelum ini nggak dihitung sebagai tes.
  const [since] = useState(() => new Date().toISOString())

  const status = useQuery({
    queryKey: ['setup', 'test', since],
    queryFn: () => getSetupTestStatus({ data: since }),
    refetchInterval: (query) => (query.state.data?.capture ? false : 2500),
  })
  const capture = status.data?.capture ?? null

  const finish = useMutation({
    mutationFn: () => completeSetup({ data: since }),
    onSuccess: async () => {
      // Ambil sesi baru dulu. invalidate saja nggak cukup: query sesi lagi nggak dipakai komponen,
      // jadi nggak di-refetch, dan guard `/_app` membaca `setupCompletedAt` lama → balik ke /setup.
      await queryClient.fetchQuery({ ...sessionQueryOptions(), staleTime: 0 })
      await navigate({ to: '/' })
    },
  })

  return (
    <SetupShell
      step="tes"
      title="Coba ketuk punggung iPhone"
      description="Ketuk dua kali sekarang, di layar ini. Ini cuma tes, hasilnya nggak dicatat."
      footer={
        <>
          <FormError error={finish.error} />
          <SetupPrimaryButton type="button" onClick={() => finish.mutate()} pending={finish.isPending}>
            {capture ? 'Selesai, masuk Beranda' : 'Lewati tes, masuk Beranda'}
          </SetupPrimaryButton>
        </>
      }
    >
      <ul aria-live="polite" className="m-0 flex list-none flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        <CheckRow
          done={Boolean(status.data?.connected || capture)}
          title="Shortcut terhubung"
          detail={status.data?.connected || capture ? 'kode cocok' : 'nunggu kiriman pertama'}
        />
        <CheckRow
          done={Boolean(capture)}
          title="Back Tap jalan"
          detail={capture ? `diterima ${jakartaTime.format(new Date(capture.receivedAt))}` : 'nunggu ketukan'}
        />
        <CheckRow
          done={Boolean(capture)}
          title="Capture tes nggak disimpan"
          detail={capture ? 'hasil tes nggak masuk draft' : 'nunggu ketukan'}
        />
      </ul>

      <section className="flex flex-col gap-1.5 rounded-xl bg-warning-subtle px-4 py-3.5">
        <h2 className="text-sm font-bold">Waktu tes, iPhone bakal nanya izin</h2>
        <p className="text-sm leading-normal">
          “Catat mau ambil screenshot” dan “mau kirim data”. Pilih <strong>Selalu Izinkan</strong>, biar nggak ditanya
          tiap Back Tap.
        </p>
      </section>
      {status.isError && <FormError error={new Error('Gagal cek status. Masih nyoba lagi…')} />}
    </SetupShell>
  )
}
