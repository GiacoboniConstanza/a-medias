import { AppIcon } from './AppIcon.tsx'
import { formatMoney } from '../lib/format.ts'
import type { SavingGoalStatus } from '../lib/saving-goal.ts'

export function MonthlySavingGoalCard({
  status,
  onOpen,
}: {
  status: SavingGoalStatus
  onOpen: () => void
}) {
  if (!status.isEnabled) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-2 border-azul-ink bg-tarjeta px-4 py-3 text-left text-tinta"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-azul-ink bg-azul-claro text-azul-ink">
          <AppIcon name="bullseye" />
        </span>
        <span className="min-w-0 flex-1 font-display text-lg font-semibold">Meta mensual de ahorro</span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-bold text-tinta">
          Configurar
          <AppIcon name="chevron-right" />
        </span>
      </button>
    )
  }

  if (status.missingBaseSalary) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="w-full rounded-2xl border-2 border-azul-ink bg-tarjeta p-4 text-left text-tinta"
      >
        <CardHeader />
        <p className="mt-3 text-sm font-semibold text-gris">Cargá tu sueldo base para calcular la meta</p>
      </button>
    )
  }

  const met = status.isMet
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`w-full rounded-2xl border-2 p-4 text-left text-tinta ${
        met ? 'border-salvia-ink bg-salvia-claro' : 'border-azul-ink bg-tarjeta'
      }`}
    >
      <CardHeader met={met} />
      <p className="mt-3 flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="font-display text-[34px] font-semibold leading-none tabular-nums">
          {formatMoney(status.savedAmount)}
        </span>
        <span className="text-[15px] font-semibold text-gris">de {formatMoney(status.targetAmount)}</span>
      </p>
      <div
        className={`mt-3 h-[10px] overflow-hidden rounded-full border-[1.5px] border-tinta ${
          met ? 'bg-azul-claro' : 'bg-azul-claro'
        }`}
      >
        <div className="h-full bg-salvia" style={{ width: `${status.barPercent}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-gris">{status.percent}% de tu meta</p>
        {met ? (
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-salvia-ink bg-tarjeta px-2.5 py-1 text-sm font-bold text-salvia-ink">
            <AppIcon name="check" /> Cumplida
          </span>
        ) : (
          <p className="text-sm font-semibold text-azul-ink">Falta separar {formatMoney(status.remaining)}</p>
        )}
      </div>
    </button>
  )
}

function CardHeader({ met = false }: { met?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-azul-ink text-azul-ink ${
          met ? 'bg-tarjeta' : 'bg-azul-claro'
        }`}
      >
        <AppIcon name="bullseye" />
      </span>
      <p className="min-w-0 flex-1 font-display text-lg font-semibold">Meta mensual de ahorro</p>
      <AppIcon name="chevron-right" className="text-gris" />
    </div>
  )
}
