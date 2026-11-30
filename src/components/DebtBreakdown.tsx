import { useEffect, useId, useRef } from 'react'
import type { DebtBreakdownBlock, DebtBreakdownView } from '../lib/debt-breakdown.ts'
import { formatMoney } from '../lib/format.ts'

function MoneyCell({ amount }: { amount: number }) {
  return (
    <span className="w-[102px] shrink-0 text-right text-base font-bold tabular-nums whitespace-nowrap text-tinta">
      {formatMoney(amount)}
    </span>
  )
}

function BlockCard({ block }: { block: DebtBreakdownBlock }) {
  return (
    <div className="rounded-2xl bg-tarjeta p-3 text-tinta">
      <p className="text-base font-bold">{block.title}</p>
      {block.note ? <p className="mt-0.5 text-sm font-semibold text-gris">{block.note}</p> : null}
      <div className="mt-2 space-y-1.5">
        {block.rows.map((row) => (
          <div key={row.label} className="grid grid-cols-[minmax(0,1fr)_10px_102px] items-start gap-x-1">
            <span className="min-w-0 text-[15px] font-semibold leading-snug max-[374px]:line-clamp-2 min-[375px]:truncate">
              {row.label}
            </span>
            <span className="w-2.5 text-center text-base font-bold tabular-nums">{row.sign}</span>
            <MoneyCell amount={row.amount} />
          </div>
        ))}
      </div>
      <div className="my-2 border-t border-dashed border-[rgba(27,36,46,0.45)]" />
      <div className="grid grid-cols-[minmax(0,1fr)_10px_102px] items-start gap-x-1">
        <span className="min-w-0 text-[15px] font-extrabold leading-snug max-[374px]:line-clamp-2 min-[375px]:truncate">
          {block.subtotalLabel}
        </span>
        <span className="w-2.5" aria-hidden />
        <span className="w-[102px] shrink-0 text-right text-base font-extrabold tabular-nums whitespace-nowrap">
          {formatMoney(block.subtotal)}
        </span>
      </div>
    </div>
  )
}

/** Desglose visual del saldo (modal), con datos estructurados. */
export function DebtBreakdown({
  view,
  className = '',
}: {
  view: DebtBreakdownView
  className?: string
}) {
  return (
    <div className={`space-y-3 text-tinta ${className}`}>
      <p className="font-display text-base font-semibold leading-tight">{view.title}</p>
      <div className="space-y-3">
        <BlockCard block={view.transfers} />
        <BlockCard block={view.shared} />
      </div>
      <div>
        <p className="text-base font-bold">3. Saldo final</p>
        <p className="mt-1 text-base font-semibold tabular-nums">{view.sumText}</p>
        <p className="mt-1 font-display text-[28px] font-semibold leading-none tabular-nums">
          = {formatMoney(view.total)}
        </p>
        <p className="mt-2 text-base font-semibold">{view.phrase}</p>
      </div>
    </div>
  )
}

/** Disparador + panel plegable del desglose (cerrado por defecto). */
export function DebtBreakdownToggle({
  view,
  open,
  onOpenChange,
}: {
  view: DebtBreakdownView
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const panelId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    panelRef.current?.scrollIntoView({ block: 'nearest' })
  }, [open])

  return (
    <div className="mt-3 border-t border-dashed border-tinta/30 pt-1">
      <button
        type="button"
        className="flex h-11 w-full items-center justify-between gap-2 text-base font-bold text-tinta"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
      >
        <span>Ver cómo se calcula</span>
        <span aria-hidden className="text-lg leading-none">
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open ? (
        <div id={panelId} ref={panelRef} className="pb-1">
          <DebtBreakdown view={view} />
        </div>
      ) : null}
    </div>
  )
}
