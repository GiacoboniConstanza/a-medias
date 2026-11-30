import type { DebtBreakdownLine } from '../lib/debt-breakdown.ts'

/** Lista tipográfica del desglose del saldo (ayuda o SaldoSheet). */
export function DebtBreakdown({
  lines,
  className = '',
}: {
  lines: readonly DebtBreakdownLine[]
  className?: string
}) {
  return (
    <div className={`space-y-1.5 text-sm font-semibold leading-[1.45] ${className}`}>
      {lines.map((line, index) => {
        const key = `${line.kind}-${index}`
        if (line.kind === 'title') {
          return (
            <p key={key} className="font-display text-base font-semibold text-title">
              {line.text}
            </p>
          )
        }
        if (line.kind === 'section') {
          return (
            <p key={key} className="pt-2 font-bold text-title">
              {line.text}
            </p>
          )
        }
        if (line.kind === 'equation') {
          return (
            <p key={key} className={line.bold ? 'font-bold text-title' : 'text-title'}>
              {line.text}
            </p>
          )
        }
        if (line.kind === 'conclusion') {
          return (
            <p key={key} className="pt-1 font-bold text-title">
              {line.text}
            </p>
          )
        }
        if (line.kind === 'note') {
          return (
            <p key={key} className="text-gris">
              {line.text}
            </p>
          )
        }
        return (
          <p key={key} className="text-title">
            {line.text}
          </p>
        )
      })}
    </div>
  )
}
