import { useState } from 'react'
import { AppIcon } from './AppIcon.tsx'
import { Sheet } from './Sheet.tsx'
import { Button, Toggle } from './ui.tsx'
import { upsertMonthlySavingGoal, type MonthlySavingGoal, type SavingGoalMode } from '../lib/api.ts'
import { formatMoney } from '../lib/format.ts'

function parseGoalValue(raw: string): number | null {
  const cleaned = raw.trim().replace(/[$\s\u00a0%]/g, '').replace(/\./g, '').replace(',', '.')
  if (!cleaned) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value)) return null
  return value
}

function displayValue(value: number, mode: SavingGoalMode): string {
  if (value <= 0) return ''
  if (mode === 'percent') {
    return Number.isInteger(value) ? String(value) : String(value).replace('.', ',')
  }
  return formatMoney(value).replace(/^\$\u00a0/, '').replace(/^\$\s?/, '')
}

export function SavingGoalSheet({
  open,
  onClose,
  userId,
  goal,
  baseSalary,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  userId: string
  goal: MonthlySavingGoal | null
  baseSalary: number
  onSaved: (goal: MonthlySavingGoal) => void | Promise<void>
}) {
  const [enabled, setEnabled] = useState(Boolean(goal?.enabled))
  const [mode, setMode] = useState<SavingGoalMode>(goal?.mode ?? 'percent')
  const [raw, setRaw] = useState(goal ? displayValue(goal.value, goal.mode) : '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [seen, setSeen] = useState(open)

  if (open !== seen) {
    setSeen(open)
    if (open) {
      setEnabled(Boolean(goal?.enabled))
      setMode(goal?.mode ?? 'percent')
      setRaw(goal ? displayValue(goal.value, goal.mode) : '')
      setError('')
      setSaving(false)
    }
  }

  const parsed = parseGoalValue(raw)
  const previewTarget =
    mode === 'percent' && baseSalary > 0 && parsed != null && parsed > 0
      ? Math.round((baseSalary * parsed) / 100)
      : null

  async function save() {
    if (!enabled) {
      setSaving(true)
      setError('')
      try {
        const saved = await upsertMonthlySavingGoal(userId, {
          enabled: false,
          mode,
          value: parsed != null && parsed >= 0 ? parsed : goal?.value ?? 0,
        })
        await onSaved(saved)
        onClose()
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'No pude guardar la meta.')
      } finally {
        setSaving(false)
      }
      return
    }

    if (parsed == null || parsed <= 0) {
      setError(mode === 'percent' ? 'Indicá un porcentaje mayor a 0.' : 'Indicá un monto mayor a 0.')
      return
    }
    if (mode === 'percent' && parsed > 100) {
      setError('El porcentaje no puede superar 100.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const saved = await upsertMonthlySavingGoal(userId, {
        enabled: true,
        mode,
        value: parsed,
      })
      await onSaved(saved)
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No pude guardar la meta.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open}
      title={<span className="text-[20px]">Meta mensual de ahorro</span>}
      onClose={onClose}
      footer={
        <Button type="button" tall disabled={saving} onClick={() => void save()}>
          Guardar
        </Button>
      }
    >
      <Toggle
        label="Activar meta mensual"
        checked={enabled}
        onClick={() => setEnabled((current) => !current)}
      />

      <div className={`mt-5 space-y-4 ${enabled ? '' : 'pointer-events-none opacity-45'}`}>
        <div>
          <p className="text-sm font-semibold text-gris">Cómo la medís</p>
          <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Modo de la meta">
            {(
              [
                { id: 'percent' as const, label: '% de tu sueldo' },
                { id: 'fixed' as const, label: 'Monto fijo' },
              ] as const
            ).map((option) => {
              const active = mode === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={!enabled}
                  onClick={() => {
                    setMode(option.id)
                    setRaw('')
                    setError('')
                  }}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-semibold ${
                    active
                      ? 'border-2 border-tinta bg-azul-claro text-tinta'
                      : 'border-[1.5px] border-azul-ink bg-tarjeta text-tinta'
                  }`}
                >
                  {active ? <AppIcon name="check" /> : null}
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <label className="block text-sm font-semibold text-gris">
          {mode === 'percent' ? 'Porcentaje' : 'Monto mensual'}
          <span className="mt-1 flex h-[52px] items-center gap-2 rounded-2xl border border-line bg-sand-soft px-3">
            {mode === 'fixed' ? <span className="font-display text-2xl font-semibold text-azul-ink">$</span> : null}
            <input
              inputMode="decimal"
              disabled={!enabled}
              value={raw}
              onChange={(event) => setRaw(event.target.value)}
              className="h-full w-full bg-transparent font-display text-2xl font-semibold tabular-nums text-tinta outline-none"
              aria-label={mode === 'percent' ? 'Porcentaje de la meta' : 'Monto fijo de la meta'}
            />
            {mode === 'percent' ? <span className="font-display text-2xl font-semibold text-azul-ink">%</span> : null}
          </span>
        </label>

        {mode === 'percent' ? (
          <div className="rounded-2xl border-[1.5px] border-azul-ink bg-azul-claro px-3.5 py-3">
            {baseSalary > 0 && previewTarget != null ? (
              <>
                <p className="font-display text-base font-semibold text-tinta">
                  Con tu sueldo actual: {formatMoney(previewTarget)}
                </p>
                <p className="mt-1 text-sm font-semibold text-gris">
                  Sueldo base vigente: {formatMoney(baseSalary)}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-base font-semibold text-tinta">
                  Todavía no cargaste tu sueldo base este mes
                </p>
                <p className="mt-1 text-sm font-semibold text-gris">
                  Cargalo en Sueldos o pasá a Monto fijo.
                </p>
              </>
            )}
          </div>
        ) : null}
      </div>

      <div className="mt-5 space-y-2.5 rounded-2xl border border-dashed border-azul-ink bg-crema px-3.5 py-3">
        <p className="flex items-start gap-2 text-sm font-semibold text-tinta">
          <AppIcon name="lock" className="mt-0.5 shrink-0" />
          <span>Es 100% personal: tu compañera no ve tu meta.</span>
        </p>
        <p className="flex items-start gap-2 text-sm font-semibold text-tinta">
          <AppIcon name="bullseye" className="mt-0.5 shrink-0" />
          <span>Seguís tu avance en Ahorros y en Informe del mes.</span>
        </p>
      </div>

      {error ? <p className="mt-3 text-sm font-semibold text-rosa-texto">{error}</p> : null}
    </Sheet>
  )
}
