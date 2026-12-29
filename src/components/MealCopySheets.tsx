import { useEffect, useMemo, useState } from 'react'
import { AppIcon } from './AppIcon.tsx'
import { Sheet } from './Sheet.tsx'
import { Button, Chip, inputClass } from './ui.tsx'
import type { MealRow } from '../lib/api.ts'
import {
  MEAL_ICON,
  MEAL_LABEL,
  MEAL_TYPES,
  argentinaISO,
  copyDayButtonLabel,
  copyMealButtonLabel,
  countMealsByType,
  dayTotals,
  defaultCopyDayChip,
  foodRowSubtitle,
  formatAmount,
  formatLongDate,
  isManualLegacy,
  resolveCopyDayIso,
  resolvedKcal,
  type CopyDayChip,
  type MealType,
} from '../lib/meals.ts'

const DAY_CHIP_LABEL: Record<CopyDayChip, string> = {
  hoy: 'Hoy',
  manana: 'Mañana',
  otro: 'Otro día',
}

function DayChips({
  chip,
  otherIso,
  todayIso,
  onChip,
  onOtherIso,
  question,
}: {
  chip: CopyDayChip
  otherIso: string
  todayIso: string
  onChip: (next: CopyDayChip) => void
  onOtherIso: (iso: string) => void
  question: string
}) {
  const selectedIso = resolveCopyDayIso(chip, todayIso, otherIso)
  return (
    <div>
      <p className="mb-2 text-sm font-bold">{question}</p>
      <div className="flex flex-wrap gap-2">
        {(['hoy', 'manana', 'otro'] as const).map((option) => (
          <Chip key={option} active={chip === option} onClick={() => onChip(option)}>
            {option === 'otro' ? (
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="calendar-day" /> {DAY_CHIP_LABEL[option]}
              </span>
            ) : (
              DAY_CHIP_LABEL[option]
            )}
          </Chip>
        ))}
      </div>
      {chip === 'otro' ? (
        <label className="mt-2 block text-sm font-bold">
          <span className="sr-only">Elegí el día</span>
          <input
            type="date"
            value={otherIso}
            onChange={(event) => onOtherIso(event.target.value)}
            className={`${inputClass} mt-1 border-[1.5px] border-azul-ink bg-card`}
          />
        </label>
      ) : null}
      <p className="mt-2 text-sm font-semibold capitalize text-muted">{formatLongDate(selectedIso)}</p>
    </div>
  )
}

export function CopyMealSheet({
  open,
  meal,
  viewingIso,
  onClose,
  onCopy,
}: {
  open: boolean
  meal: MealRow | null
  viewingIso: string
  onClose: () => void
  onCopy: (input: { eatenOn: string; mealType: MealType }) => Promise<void>
}) {
  const todayIso = argentinaISO()
  const [chip, setChip] = useState<CopyDayChip>('hoy')
  const [otherIso, setOtherIso] = useState(todayIso)
  const [mealType, setMealType] = useState<MealType>('almuerzo')
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!open || !meal) return
    const nextChip = defaultCopyDayChip(viewingIso, todayIso)
    setChip(nextChip)
    setOtherIso(resolveCopyDayIso(nextChip === 'otro' ? 'otro' : nextChip, todayIso, todayIso))
    setMealType(meal.mealType)
    setPending(false)
    setFormError('')
  }, [open, meal, viewingIso, todayIso])

  const destIso = resolveCopyDayIso(chip, todayIso, otherIso)
  const kcal = meal ? resolvedKcal(meal) ?? meal.kcal : null

  async function confirm() {
    if (!meal || pending) return
    setPending(true)
    setFormError('')
    try {
      await onCopy({ eatenOn: destIso, mealType })
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No pudimos copiar la comida. Revisá la conexión y probá de nuevo.',
      )
      setPending(false)
    }
  }

  return (
    <Sheet
      open={open}
      title="Copiar comida"
      onClose={onClose}
      footer={
        <Button disabled={pending || !meal} onClick={() => void confirm()}>
          {pending ? 'Copiando…' : copyMealButtonLabel(destIso, todayIso)}
        </Button>
      }
    >
      {meal ? (
        <>
          <div className="mb-4 rounded-[14px] bg-crema p-3">
            <p className="font-display text-lg font-semibold">{meal.name}</p>
            <p className="mt-0.5 text-sm font-semibold text-muted">
              {foodRowSubtitle({
                label: meal.portionLabel,
                qty: meal.portionQty,
                grams: meal.portionGrams,
                proteinG: meal.proteinG,
                foodSource: meal.foodSource,
                manualLegacy: isManualLegacy(meal),
              })}
              {kcal != null ? ` · ${formatAmount(kcal)} calorías` : ''}
            </p>
            {meal.foodSource === 'recipe' ? (
              <p className="mt-2 flex gap-2 rounded-xl bg-azul-claro px-2.5 py-2 text-sm font-semibold text-azul-ink">
                <AppIcon name="circle-info" className="mt-0.5 shrink-0" />
                <span>Se guarda aparte: si después cambiás la receta, esta copia no cambia.</span>
              </p>
            ) : null}
          </div>

          <div className="mb-4">
            <DayChips
              chip={chip}
              otherIso={otherIso}
              todayIso={todayIso}
              onChip={setChip}
              onOtherIso={setOtherIso}
              question="¿Para qué día?"
            />
          </div>

          <div className="mb-2">
            <p className="mb-2 text-sm font-bold">¿En qué momento?</p>
            <div className="flex flex-wrap gap-2">
              {MEAL_TYPES.map((type) => (
                <Chip key={type} active={mealType === type} onClick={() => setMealType(type)}>
                  <span className="inline-flex items-center gap-1.5">
                    <AppIcon name={MEAL_ICON[type]} />
                    {MEAL_LABEL[type]}
                  </span>
                </Chip>
              ))}
            </div>
          </div>
          {formError ? <p className="mt-3 text-sm font-bold text-tinta">{formError}</p> : null}
        </>
      ) : null}
    </Sheet>
  )
}

export function CopyDaySheet({
  open,
  meals,
  viewingIso,
  viewingLabel,
  onClose,
  onCopy,
}: {
  open: boolean
  meals: MealRow[]
  viewingIso: string
  viewingLabel: string
  onClose: () => void
  onCopy: (eatenOn: string) => Promise<void>
}) {
  const todayIso = argentinaISO()
  const [chip, setChip] = useState<CopyDayChip>('hoy')
  const [otherIso, setOtherIso] = useState(todayIso)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!open) return
    const nextChip = defaultCopyDayChip(viewingIso, todayIso)
    setChip(nextChip)
    setOtherIso(todayIso)
    setPending(false)
    setFormError('')
  }, [open, viewingIso, todayIso])

  const destIso = resolveCopyDayIso(chip, todayIso, otherIso)
  const sameDay = destIso === viewingIso
  const totals = useMemo(() => dayTotals(meals), [meals])
  const byType = useMemo(() => countMealsByType(meals), [meals])
  const typeRows = MEAL_TYPES.filter((type) => (byType[type] ?? 0) > 0)

  async function confirm() {
    if (pending || sameDay || meals.length === 0) return
    setPending(true)
    setFormError('')
    try {
      await onCopy(destIso)
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No pudimos copiar el día. Revisá la conexión y probá de nuevo.',
      )
      setPending(false)
    }
  }

  return (
    <Sheet
      open={open}
      title="Copiar todo el día"
      onClose={onClose}
      footer={
        <Button disabled={pending || sameDay || meals.length === 0} onClick={() => void confirm()}>
          {pending ? 'Copiando…' : copyDayButtonLabel(meals.length, destIso, todayIso)}
        </Button>
      }
    >
      <div className="mb-4 rounded-[14px] bg-crema p-3">
        <p className="text-sm font-semibold text-muted">
          Desde {viewingLabel.toLowerCase()} · {formatLongDate(viewingIso)}
        </p>
        <p className="mt-1 text-sm font-bold">
          {meals.length} {meals.length === 1 ? 'comida' : 'comidas'} · {formatAmount(totals.protein)} g
          de proteína · {formatAmount(totals.kcal)} calorías
        </p>
        <ul className="mt-2 divide-y divide-dashed divide-line">
          {typeRows.map((type) => (
            <li key={type} className="flex items-center gap-2 py-1.5 text-sm font-semibold">
              <AppIcon name={MEAL_ICON[type]} className="text-azul-ink" />
              <span className="flex-1">{MEAL_LABEL[type]}</span>
              <span className="text-muted">
                {byType[type]} {byType[type] === 1 ? 'comida' : 'comidas'}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-3">
        <DayChips
          chip={chip}
          otherIso={otherIso}
          todayIso={todayIso}
          onChip={setChip}
          onOtherIso={setOtherIso}
          question="¿A qué día lo copiás?"
        />
      </div>

      {sameDay ? (
        <p className="mb-3 flex gap-2 rounded-[14px] bg-rosa-claro px-2.5 py-2 text-sm font-semibold text-tinta">
          <AppIcon name="circle-info" className="mt-0.5 shrink-0" />
          <span>Elegí otro día: copiar todo el día sobre el mismo duplicaría las comidas.</span>
        </p>
      ) : (
        <p className="mb-3 flex gap-2 rounded-[14px] bg-salvia-claro px-2.5 py-2 text-sm font-semibold text-salvia-ink">
          <AppIcon name="circle-info" className="mt-0.5 shrink-0" />
          <span>Se suman a las comidas que ya tengas ese día, sin borrar nada.</span>
        </p>
      )}
      {formError ? <p className="text-sm font-bold text-tinta">{formError}</p> : null}
    </Sheet>
  )
}
