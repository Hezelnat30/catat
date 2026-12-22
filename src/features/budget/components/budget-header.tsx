import { icons } from '@/constants/icons';
import { Link } from '@tanstack/react-router';


const BackIcon = icons.back

/** Judul sub-halaman Anggaran + tombol kembali ke /budget. */
export function BudgetHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="flex items-center gap-2">
      <Link to="/budget" aria-label="Kembali ke Anggaran" className="-ml-2 flex size-11 items-center justify-center rounded-full">
        <BackIcon size={24} aria-hidden />
      </Link>
      <div>
        <h1 className="text-xl font-extrabold">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
    </header>
  )
}
