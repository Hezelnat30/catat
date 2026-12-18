import { createFileRoute } from '@tanstack/react-router'
import { UnderConstruction } from '@/components/common'

// SEMENTARA: halaman lengkap dibangun di F5.
export const Route = createFileRoute('/_app/')({ component: Home })

function Home() {
  return <UnderConstruction title="Beranda" />
}
