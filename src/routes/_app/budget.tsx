import { createFileRoute } from '@tanstack/react-router'
import { UnderConstruction } from '@/components/common'

// SEMENTARA: halaman lengkap dibangun di F6.
export const Route = createFileRoute('/_app/budget')({ component: Page })

function Page() {
  return <UnderConstruction title="Anggaran" />
}
