import { Skeleton } from '@/components/ui/skeleton'

/** Pending component halaman data (loader belum selesai). */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4 py-8" aria-busy="true" aria-label="Memuat">
      <Skeleton className="h-7 w-40" />
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-16 w-full rounded-lg" />
      <Skeleton className="h-48 w-full rounded-lg" />
    </div>
  )
}
