import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router'
import { AppIcon } from '../components/AppIcon.tsx'
import { CompositionBar } from '../components/CompositionBar.tsx'
import { SectionHeader } from '../components/SectionHeader.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { Sprout } from '../components/Sprout.tsx'
import { Button, inputClass } from '../components/ui.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useModules } from '../context/ModulesProvider.tsx'
import {
  loadMealsForRange,
  loadNutritionGoals,
  saveProteinGoal,
  type MealRow,
} from '../lib/api.ts'
import {
  argentinaISO,
  buildWeekDayBars,
  closedLoggedIsos,
  formatAmount,
  formatWeekRangeLabel,
  parseMacro,
  topRepeatedMeals,
  weekGoalBand,
  weekGoalLinePx,
  weekChartMaxScale,
  weekProteinAverage,
  weekSecondaryTotals,
  weekWindow,
  weekWindowTitle,
  type WeekDayBar,
} from '../lib/meals.ts'

export function MealsWeekScreen() {
  const { profile } = useAuth()
  const { enabled, ready } = useModules()
  const today = argentinaISO()
  const [weekOffset, setWeekOffset] = useState(0)
  const [meals, setMeals] = useState<MealRow[]>([])
  const [proteinGoal, setProteinGoal] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [whatOpen, setWhatOpen] = useState(false)
  const [goalOpen, setGoalOpen] = useState(false)

  const { fromISO, toISO } = useMemo(() => weekWindow(today, weekOffset), [today, weekOffset])
  const includesToday = toISO === today

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const rows = await loadMealsForRange(fromISO, toISO)
      setMeals(rows)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cargar el resumen de la semana.')
      setMeals([])
    } finally {
      setLoading(false)
    }
  }, [fromISO, toISO])

  useEffect(() => {
    if (!profile) return
    let active = true
    loadNutritionGoals()
      .then((goals) => {
        if (active) setProteinGoal(goals.proteinG)
      })
      .catch((err: Error) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [profile])

  useEffect(() => {
    if (!profile) return
    void reload()
  }, [profile, reload])

  const bars = useMemo(
    () => buildWeekDayBars(meals, fromISO, toISO, today, proteinGoal),
    [meals, fromISO, toISO, today, proteinGoal],
  )
  const proteinSummary = useMemo(() => weekProteinAverage(bars, today), [bars, today])
  const goalBand = useMemo(() => weekGoalBand(bars, today, proteinGoal), [bars, today, proteinGoal])
  const repeated = useMemo(() => topRepeatedMeals(meals), [meals])
  const secondary = useMemo(
    () => weekSecondaryTotals(meals, closedLoggedIsos(bars, today)),
    [meals, bars, today],
  )
  const hasAnyMeal = meals.length > 0
  const hasGoal = proteinGoal != null && proteinGoal > 0
  const maxLogged = Math.max(0, ...bars.filter((day) => day.logged).map((day) => day.protein))
  const maxScale = weekChartMaxScale(proteinGoal, maxLogged)
  const goalLine =
    hasGoal && proteinGoal != null ? weekGoalLinePx(proteinGoal, maxScale) : null

  const chartAria = useMemo(() => {
    const parts = bars.map((day) => {
      if (!day.logged) return `${day.label.toLowerCase()} sin anotar`
      if (day.status === 'current') return `${day.label.toLowerCase()} ${formatAmount(day.protein)} g en curso`
      return `${day.label.toLowerCase()} ${formatAmount(day.protein)} g`
    })
    const goalText = hasGoal ? ` Objetivo actual: ${formatAmount(proteinGoal as number)} g.` : ''
    return `Proteína diaria del ${formatWeekRangeLabel(fromISO, toISO)}: ${parts.join(', ')}.${goalText}`
  }, [bars, fromISO, toISO, hasGoal, proteinGoal])

  const legend = useMemo(() => {
    const showOk = hasGoal && bars.some((day) => day.status === 'ok')
    const showLow = hasGoal && bars.some((day) => day.status === 'low')
    const showCurrent = bars.some((day) => day.status === 'current')
    const showEmpty = bars.some((day) => day.status === 'empty')
    return { showOk, showLow, showCurrent, showEmpty }
  }, [bars, hasGoal])

  if (!profile) return null
  if (ready && !enabled.includes('comidas')) return <Navigate to="/" replace />

  const metaLine = (() => {
    if (!proteinSummary) return null
    if (proteinSummary.mode === 'todayOnly') {
      return hasGoal
        ? `Hoy, en curso · objetivo actual: ${formatAmount(proteinGoal as number)} g`
        : 'Hoy, en curso'
    }
    return hasGoal
      ? `Promedio · objetivo actual: ${formatAmount(proteinGoal as number)} g`
      : 'Promedio'
  })()

  return (
    <>
      <SectionHeader
        lead="crumb"
        module="comidas"
        aside={
          <>
            <span className="inline-flex items-center gap-1 rounded-2xl bg-rosa-claro px-3 py-1.5 text-sm font-semibold text-tinta">
              <AppIcon name="lock" /> Solo vos
            </span>
            <button
              type="button"
              aria-label="¿Qué es cada cosa? Calorías, proteína, hidratos y grasas"
              onClick={() => setWhatOpen(true)}
              className="grid h-11 w-11 place-items-center rounded-full bg-card text-tinta shadow-soft"
            >
              <AppIcon name="circle-question" className="text-lg" />
            </button>
          </>
        }
      />

      <div className="mb-3 flex items-center justify-between gap-3">
        <button
          type="button"
          aria-label="Semana anterior"
          onClick={() => setWeekOffset((current) => current - 1)}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-mostaza-ink shadow-soft"
        >
          <AppIcon name="chevron-left" />
        </button>
        <div className="min-w-0 text-center">
          <h1 className="font-display text-[1.875rem] font-semibold leading-[1.15]">
            {weekWindowTitle(weekOffset)}
          </h1>
          <p className="mt-1 text-sm font-semibold text-muted">{formatWeekRangeLabel(fromISO, toISO)}</p>
        </div>
        <button
          type="button"
          aria-label="Semana siguiente"
          aria-disabled={weekOffset === 0}
          disabled={weekOffset === 0}
          onClick={() => setWeekOffset((current) => Math.min(0, current + 1))}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-mostaza-ink shadow-soft disabled:text-gris-claro disabled:opacity-100"
        >
          <AppIcon name="chevron-right" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Cargando resumen de la semana">
          <div className="h-72 rounded-2xl border-2 border-azul-ink bg-card opacity-60" />
          <div className="h-48 rounded-2xl border-2 border-azul-ink bg-card opacity-60" />
        </div>
      ) : null}

      {!loading && error ? (
        <div className="rounded-2xl border-2 border-azul-ink bg-card p-4 text-center">
          <p className="font-semibold" role="alert">
            <AppIcon name="circle-exclamation" className="mr-1" />
            No pudimos cargar el resumen de la semana.
          </p>
          <Button className="mt-3 min-h-11" variant="alt" onClick={() => void reload()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {!loading && !error && !hasAnyMeal ? (
        <div className="flex flex-col items-center px-4 py-8 text-center">
          <Sprout module="comidas" size={72} />
          <p className="mt-3 font-display text-lg font-semibold">
            No anotaste comidas en estos 7 días.
          </p>
          <p className="mt-1 max-w-xs text-sm font-semibold text-muted">
            {includesToday
              ? 'Cuando anotes en Día, acá vas a ver tu promedio y lo que más repetís.'
              : 'En esta semana no hay comidas anotadas.'}
          </p>
        </div>
      ) : null}

      {!loading && !error && hasAnyMeal && proteinSummary ? (
        <section className="mb-3 rounded-2xl border-2 border-azul-ink bg-card p-4" aria-label="Proteína de la semana">
          <p className="font-display font-semibold leading-[1.1]">
            <span className="text-[2.125rem] tabular-nums">{formatAmount(proteinSummary.grams)}&nbsp;g</span>{' '}
            <span className="text-lg">de proteína por día</span>
          </p>
          <div className="mt-0.5 flex min-h-11 items-center justify-between gap-2">
            <p className="text-sm font-semibold tabular-nums text-muted">{metaLine}</p>
            <button
              type="button"
              onClick={() => setGoalOpen(true)}
              className="inline-flex min-h-11 shrink-0 items-center gap-1 pl-2 text-sm font-bold text-mostaza-ink"
            >
              <AppIcon name="bullseye" /> {hasGoal ? 'Objetivo' : 'Poner un objetivo'}
            </button>
          </div>

          {goalBand && goalBand.evaluated > 0 ? (
            <div className="mt-0.5 flex min-h-11 items-center justify-between gap-2 rounded-xl border-[1.5px] border-salvia-ink bg-salvia-claro px-3 py-2.5 text-sm text-tinta">
              <span className="inline-flex min-w-0 items-center gap-2">
                <AppIcon name="circle-check" className="shrink-0 text-salvia-ink" />
                <span>
                  <strong className="tabular-nums">
                    {goalBand.evaluated === 1
                      ? `${goalBand.onGoal} de 1 día`
                      : `${goalBand.onGoal} de ${goalBand.evaluated} días`}
                  </strong>{' '}
                  en objetivo
                </span>
              </span>
              {goalBand.unloggedClosed > 0 ? (
                <span className="shrink-0 font-semibold tabular-nums text-salvia-ink">
                  {goalBand.unloggedClosed} sin anotar
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="mt-2.5 border-t border-dashed border-line pt-2">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-bold">Proteína por día (g)</span>
              {goalLine != null && hasGoal ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-azul-ink">
                  <span className="sem-goal-dash" aria-hidden="true" />
                  Objetivo {formatAmount(proteinGoal as number)}&nbsp;g
                </span>
              ) : null}
            </div>
            <div role="img" aria-label={chartAria}>
              <div className="mb-1.5 grid grid-cols-7 gap-1.5">
                {bars.map((day) => (
                  <span
                    key={`v-${day.iso}`}
                    className={`text-center text-sm tabular-nums ${valueClass(day)}`}
                  >
                    {day.valueLabel}
                  </span>
                ))}
              </div>
              <div className="sem-plot relative grid grid-cols-7 items-end gap-1.5 border-b border-dashed border-line">
                {goalLine != null ? (
                  <div
                    className="pointer-events-none absolute right-0 left-0 z-[1] border-t border-dashed border-azul-ink"
                    style={{ bottom: `${goalLine}px` }}
                    aria-hidden="true"
                  />
                ) : null}
                {bars.map((day) => (
                  <div key={`b-${day.iso}`} className="relative z-[2] flex h-full flex-col items-center justify-end">
                    <span
                      className={`sem-bar ${day.status}`}
                      style={{ height: `${day.heightPx}px` }}
                      aria-hidden="true"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-7 gap-1.5">
                {bars.map((day) => (
                  <span
                    key={`d-${day.iso}`}
                    className={`text-center text-sm font-semibold ${
                      day.isToday && day.label === 'Hoy' ? 'font-bold text-azul-ink' : 'text-muted'
                    }`}
                  >
                    {day.label}
                  </span>
                ))}
              </div>
            </div>
            {(legend.showOk || legend.showLow || legend.showCurrent || legend.showEmpty) &&
            (hasGoal || legend.showCurrent || legend.showEmpty) ? (
              <div className="sem-legend mt-2.5" aria-hidden="true">
                {hasGoal && legend.showOk ? (
                  <span className="sem-leg-item">
                    <span className="sem-sw ok" />
                    En objetivo
                  </span>
                ) : null}
                {hasGoal && legend.showLow ? (
                  <span className="sem-leg-item">
                    <span className="sem-sw low" />
                    Debajo
                  </span>
                ) : null}
                {legend.showCurrent ? (
                  <span className="sem-leg-item">
                    <span className="sem-sw cur" />
                    En curso (hoy)
                  </span>
                ) : null}
                {legend.showEmpty ? (
                  <span className="sem-leg-item">
                    <span className="sem-sw empty" />
                    Sin anotar
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {secondary ? (
            <div className="mt-3 border-t border-dashed border-line pt-3">
              <p className="text-sm font-semibold text-muted">
                Promedio: {formatAmount(secondary.avgKcal)} calorías por día
                {secondary.phrase ? (
                  <>
                    {' '}
                    · Composición: {secondary.phrase}
                  </>
                ) : null}
              </p>
              {secondary.shares ? (
                <CompositionBar shares={secondary.shares} scope="la semana" className="mt-2" />
              ) : null}
              {secondary.incompleteCount > 0 ? (
                <p className="mt-1.5 text-sm font-semibold text-muted">
                  La barra y las calorías no cuentan lo cargado a mano.
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {!loading && !error && hasAnyMeal ? (
        <section className="mb-3 rounded-2xl border-2 border-azul-ink bg-card px-4 pt-3 pb-1.5" aria-label="Comidas más repetidas">
          <header className="mb-1 flex h-12 items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-full border-[1.5px] border-azul-ink bg-azul-claro text-azul-ink">
              <AppIcon name="rotate-right" />
            </span>
            <h2 className="font-display text-lg font-semibold">Comidas más repetidas</h2>
          </header>
          {repeated.length === 0 ? (
            <p className="border-t border-dashed border-line py-3 text-sm font-semibold text-muted">
              Todavía no repetiste ninguna comida en estos 7 días.
            </p>
          ) : (
            repeated.map((row) => (
              <div
                key={row.name}
                className="grid min-h-[54px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-dashed border-line py-2"
              >
                <div className="min-w-0">
                  <span className="block text-sm font-bold text-tinta">{row.name}</span>
                  <span className="mt-0.5 block text-sm font-semibold tabular-nums text-muted">
                    {formatAmount(row.avgProtein)}&nbsp;g de proteína por vez
                    {row.isRecipe ? ' · Receta' : ''}
                  </span>
                </div>
                <span className="inline-flex min-h-7 items-center justify-center rounded-full border-[1.5px] border-azul-ink bg-crema px-2.5 text-sm font-bold tabular-nums text-tinta">
                  {row.count} {row.count === 1 ? 'vez' : 'veces'}
                </span>
              </div>
            ))
          )}
        </section>
      ) : null}

      <WhatIsSheet open={whatOpen} onClose={() => setWhatOpen(false)} />
      <GoalSheet
        open={goalOpen}
        ownerId={profile.id}
        proteinGoal={proteinGoal}
        onClose={() => setGoalOpen(false)}
        onSaved={(next) => {
          setProteinGoal(next)
          setGoalOpen(false)
        }}
      />
    </>
  )
}

function valueClass(day: WeekDayBar): string {
  if (day.status === 'ok') return 'font-bold text-tinta'
  if (day.status === 'current') return 'font-bold text-azul-ink'
  return 'font-semibold text-muted'
}

function WhatIsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet
      open={open}
      title="¿Qué es cada cosa?"
      onClose={onClose}
      footer={<Button onClick={onClose}>Entendido</Button>}
    >
      <p className="mb-4 text-sm font-semibold leading-snug">
        Lo que comés tiene tres partes: proteína, hidratos y grasas. Las tres dan energía, y esa energía se mide en
        calorías.
      </p>
      <p className="text-sm font-semibold leading-snug text-muted">
        En Semana ves el promedio de proteína de los días que anotaste, cuántos llegaron al objetivo actual y las
        comidas que más repetís.
      </p>
    </Sheet>
  )
}

function GoalSheet({
  open,
  ownerId,
  proteinGoal,
  onClose,
  onSaved,
}: {
  open: boolean
  ownerId: string
  proteinGoal: number | null
  onClose: () => void
  onSaved: (goal: number | null) => void
}) {
  const [value, setValue] = useState('')
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!open) return
    setValue(proteinGoal == null ? '' : String(proteinGoal).replace('.', ','))
    setFormError('')
  }, [open, proteinGoal])

  async function save() {
    const trimmed = value.trim()
    const parsed = trimmed ? parseMacro(trimmed) : null
    if (trimmed && parsed == null) {
      setFormError('Los gramos tienen que ser 0 o más.')
      return
    }
    setPending(true)
    try {
      await saveProteinGoal(ownerId, parsed)
      onSaved(parsed)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo guardar.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Sheet
      open={open}
      title="Tu objetivo de proteína"
      onClose={onClose}
      footer={
        <Button disabled={pending} onClick={() => void save()}>
          Guardar
        </Button>
      }
    >
      <p className="mb-3 text-sm font-semibold leading-snug text-muted">
        Cuántos gramos de proteína querés comer por día. Si lo dejás vacío, ves lo que comiste, pero sin la barra.
      </p>
      <label className="block text-sm font-bold">
        <span className="mb-1 block text-muted">Gramos por día</span>
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          inputMode="decimal"
          className={inputClass}
        />
      </label>
      {formError ? <p className="mt-2 text-sm font-bold text-tinta">{formError}</p> : null}
    </Sheet>
  )
}
