import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AppIcon } from './AppIcon.tsx'

/** Fila «‹ Título» de pantallas de segundo nivel (scrollea; no sticky). */
export function FinanceSecondTitle({
  backTo,
  title,
  aside,
  truncate = false,
  className = '',
}: {
  backTo: string
  title: string
  aside?: ReactNode
  truncate?: boolean
  className?: string
}) {
  return (
    <div className={`flex h-11 items-center gap-1 ${className}`}>
      <Link to={backTo} aria-label="Volver" className="grid h-11 w-11 shrink-0 place-items-center text-tinta">
        <AppIcon name="chevron-left" className="text-base" />
      </Link>
      <h1
        className={`min-w-0 flex-1 font-display text-[34px] font-semibold leading-tight text-tinta ${
          truncate ? 'truncate' : ''
        }`}
      >
        {title}
      </h1>
      {aside ? <div className="flex shrink-0 items-center gap-1">{aside}</div> : null}
    </div>
  )
}
