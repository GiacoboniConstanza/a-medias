import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { AppIcon } from '../components/AppIcon.tsx'
import { ModuleTitle } from '../components/ModulePill.tsx'
import { IconPicker } from '../components/IconPicker.tsx'
import { DaySprout } from '../components/Sprout.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { Button, inputClass } from '../components/ui.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useModules } from '../context/ModulesProvider.tsx'
import { loadMealDaysInRange } from '../lib/api.ts'
import {
  addDays,
  ALL_DAYS,
  COMIDAS_HABIT_ICON,
  COMIDAS_HABIT_NAME,
  COMIDAS_HABIT_SOURCE,
  habitsForDay,
  hasActiveComidasHabit,
  isComidasHabit,
  isHabitDoneOn,
  normalizeDays,
  sproutStage,
  startOfWeek,
  todayCounterLabel,
  todayProgress,
  visibleHabits,
  weekCounter,
  weekCounterLabel,
  weekSnapshots,
  weekTitle,
  WEEKDAYS,
  type Habit,
  type HabitCheck,
  type HabitSource,
  type Weekday,
} from '../lib/habits.ts'
import { todayISO } from '../lib/month.ts'
import { supabase } from '../lib/supabase.ts'

function mapHabit(row: {
  id: string
  name: string
  icon_name: string
  days_of_week: number[]
  archived: boolean
  source: string | null
}): Habit {
  return {
    id: row.id,
    name: row.name,
    iconName: row.icon_name,
    daysOfWeek: row.days_of_week,
    archived: row.archived,
    source: row.source === COMIDAS_HABIT_SOURCE ? COMIDAS_HABIT_SOURCE : null,
  }
}

const HABIT_SELECT = 'id, name, icon_name, days_of_week, archived, source'

export function HabitsScreen() {
  const { profile } = useAuth()
  const { enabled, ready } = useModules()
  const [habits, setHabits] = useState<Habit[]>([])
  const [checks, setChecks] = useState<HabitCheck[]>([])
  const [mealDays, setMealDays] = useState<string[]>([])
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [sheetHabit, setSheetHabit] = useState<Habit | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [autoTipId, setAutoTipId] = useState<string | null>(null)

  const comidasOn = enabled.includes('comidas')

  useEffect(() => {
    if (!profile) return
    let active = true
    supabase
      .from('habits')
      .select(HABIT_SELECT)
      .eq('archived', false)
      .order('created_at')
      .then(({ data, error: loadError }) => {
        if (!active) return
        if (loadError) {
          setError(loadError.message)
          setHabits([])
        } else {
          setHabits((data ?? []).map(mapHabit))
        }
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [profile])

  useEffect(() => {
    if (!profile) return
    const today = new Date()
    const currentWeek = startOfWeek(today)
    const start = weekStart < currentWeek ? weekStart : currentWeek
    const end = addDays(weekStart, 6) > today ? addDays(weekStart, 6) : today
    const from = todayISO(start)
    const to = todayISO(end)
    let active = true
    supabase
      .from('habit_checks')
      .select('habit_id, day')
      .gte('day', from)
      .lte('day', to)
      .then(({ data, error: loadError }) => {
        if (!active) return
        if (loadError) {
          setError(loadError.message)
          return
        }
        setChecks((data ?? []).map((row) => ({ habitId: row.habit_id, day: row.day })))
      })
    if (comidasOn) {
      void loadMealDaysInRange(from, to)
        .then((days) => {
          if (!active) return
          setMealDays(days)
        })
        .catch((caught: unknown) => {
          if (!active) return
          setError(caught instanceof Error ? caught.message : 'No se pudieron cargar las comidas.')
        })
    } else {
      setMealDays([])
    }
    return () => {
      active = false
    }
  }, [profile, weekStart, comidasOn])

  if (!profile) return null
  if (ready && !enabled.includes('habitos')) return <Navigate to="/" replace />

  const shown = visibleHabits(habits, enabled)
  const today = new Date()
  const todayIso = todayISO(today)
  const progress = todayProgress(shown, checks, today, mealDays)
  const days = weekSnapshots(shown, checks, weekStart, today, mealDays)
  const counter = weekCounter(days)
  const todayHabits = habitsForDay(shown, today)
  const weekday = new Intl.DateTimeFormat('es-AR', { weekday: 'long' }).format(today)

  async function toggleDone(habit: Habit) {
    if (pendingId || isComidasHabit(habit)) return
    const exists = checks.some((check) => check.habitId === habit.id && check.day === todayIso)
    setPendingId(habit.id)
    setError('')
    setChecks((current) =>
      exists ? current.filter((check) => !(check.habitId === habit.id && check.day === todayIso)) : [...current, { habitId: habit.id, day: todayIso }],
    )
    const result = exists
      ? await supabase.from('habit_checks').delete().eq('habit_id', habit.id).eq('day', todayIso)
      : await supabase.from('habit_checks').insert({ habit_id: habit.id, day: todayIso })
    setPendingId(null)
    if (result.error) {
      setChecks((current) =>
        exists ? [...current, { habitId: habit.id, day: todayIso }] : current.filter((check) => !(check.habitId === habit.id && check.day === todayIso)),
      )
      setError(result.error.message)
    }
  }

  function openNew() {
    setSheetHabit(null)
    setSheetOpen(true)
  }

  function openEdit(habit: Habit) {
    setSheetHabit(habit)
    setSheetOpen(true)
  }

  return (
    <>
      <header className="mb-4 flex min-h-11 items-center justify-between gap-1">
        <ModuleTitle module="habitos" />
        <span className="inline-flex items-center gap-1 rounded-2xl bg-salvia-claro px-3 py-1.5 text-sm font-semibold text-mostaza-ink">
          <AppIcon name="lock" /> Solo vos
        </span>
      </header>
      <div className="mb-3 flex items-center justify-between gap-3">
        <button type="button" aria-label="Semana anterior" onClick={() => setWeekStart((current) => addDays(current, -7))} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-mostaza-ink shadow-soft">
          <AppIcon name="chevron-left" />
        </button>
        <h1 className="text-center font-display text-[1.75rem] font-semibold leading-tight">{weekTitle(weekStart, today)}</h1>
        <button type="button" aria-label="Semana siguiente" onClick={() => setWeekStart((current) => addDays(current, 7))} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card text-mostaza-ink shadow-soft">
          <AppIcon name="chevron-right" />
        </button>
      </div>
      {todayISO(weekStart) !== todayISO(startOfWeek(today)) ? (
        <div className="mb-3 flex justify-center">
          <button type="button" onClick={() => setWeekStart(startOfWeek(new Date()))} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold text-title shadow-soft">
            Hoy
          </button>
        </div>
      ) : null}
      <section className="mb-3 rounded-2xl bg-card px-3 py-3 border-2 border-azul-ink">
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold text-muted">
            <AppIcon name="sun" className="text-mostaza-ink" /> Tu semana en brotes
          </h2>
          <p className="text-sm font-semibold text-title">{counter.elapsed > 0 ? weekCounterLabel(counter.touched, counter.elapsed) : 'Sin hábitos'}</p>
        </div>
        <div className="mt-1.5 flex justify-between">
          {days.map((day, index) => {
            const meta = WEEKDAYS[index]
            const stage = sproutStage(day.done, day.scheduled, day.when)
            const detail = day.when === 'future' || day.scheduled === 0 ? 'sin brote' : `${day.done} de ${day.scheduled}`
            return (
              <div
                key={day.iso}
                className={`flex w-10 flex-col items-center rounded-2xl py-1 ${day.when === 'today' ? 'bg-salvia-claro text-mostaza-ink' : 'text-muted'}`}
                aria-label={`${meta?.name ?? ''}, ${detail}`}
              >
                <DaySprout stage={stage} />
                <span className="text-sm font-semibold">{meta?.label}</span>
              </div>
            )
          })}
        </div>
      </section>
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-sm font-bold text-muted">Hoy · {weekday}</h2>
        <p className="text-sm font-semibold text-title">
          {progress.total > 0 ? `${todayCounterLabel(progress.done, progress.total)} hoy` : 'Nada para hoy'}
        </p>
      </div>
      {loading ? <p className="py-6 text-center font-semibold text-muted">Cargando hábitos…</p> : null}
      {!loading && todayHabits.length === 0 ? <p className="py-4 text-center text-sm font-bold text-muted">Hoy no hay hábitos. Podés sumar uno.</p> : null}
      <ul>
        {todayHabits.map((habit) => {
          const auto = isComidasHabit(habit)
          const done = isHabitDoneOn(habit, checks, todayIso, mealDays)
          const tipOpen = autoTipId === habit.id
          return (
            <li key={habit.id} className="mb-2">
              <div className="flex min-h-[58px] items-center gap-2 rounded-[22px] bg-card py-1.5 pl-4 pr-2.5 border-2 border-azul-ink">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-salvia-claro text-mostaza-ink">
                  <AppIcon name={habit.iconName} />
                </span>
                <button type="button" onClick={() => openEdit(habit)} className="min-h-11 min-w-0 flex-1 text-left text-[15.5px] font-bold">
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    {habit.name}
                    {auto ? (
                      <span className="inline-flex items-center rounded-2xl bg-salvia-claro px-2 py-0.5 text-xs font-semibold text-mostaza-ink">
                        automático
                      </span>
                    ) : null}
                  </span>
                </button>
                {auto ? (
                  <button
                    type="button"
                    aria-label={done ? 'Hecho: se tilda solo' : 'Se tilda solo cuando cargás una comida'}
                    onClick={() => setAutoTipId((current) => (current === habit.id ? null : habit.id))}
                    className={`inline-flex min-h-11 min-w-[92px] items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold ${
                      done ? 'border-[1.5px] border-tinta bg-mostaza text-tinta' : 'border-2 border-azul text-mostaza-ink'
                    }`}
                  >
                    {done ? (
                      <>
                        <AppIcon name="check" /> Hecho
                      </>
                    ) : (
                      <AppIcon name="circle-info" />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={pendingId === habit.id}
                    onClick={() => void toggleDone(habit)}
                    className={`inline-flex min-h-11 min-w-[92px] items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold ${
                      done ? 'border-[1.5px] border-tinta bg-mostaza text-tinta' : 'border-2 border-azul text-mostaza-ink'
                    }`}
                  >
                    {done ? (
                      <>
                        <AppIcon name="check" /> Hecho
                      </>
                    ) : (
                      'Marcar'
                    )}
                  </button>
                )}
              </div>
              {auto && tipOpen ? (
                <p className="mt-1 px-2 text-sm font-semibold text-muted">
                  Se tilda solo cuando cargás una comida.{' '}
                  <Link to="/comidas" className="font-bold text-mostaza-ink underline">
                    Ir a Comidas
                  </Link>
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={openNew}
        className="mt-1 flex min-h-[52px] w-full items-center gap-3 rounded-[22px] border-2 border-dashed border-line px-4 text-left"
      >
        <span className="grid h-11 w-11 place-items-center rounded-full bg-sand text-muted">
          <AppIcon name="plus" />
        </span>
        <span className="font-semibold text-muted">Nuevo hábito</span>
      </button>
      {error ? <p className="mt-3 text-center text-sm font-bold text-tinta">{error}</p> : null}
      <HabitSheet
        open={sheetOpen}
        habit={sheetHabit}
        ownerId={profile.id}
        canAddComidas={comidasOn && !hasActiveComidasHabit(habits)}
        onClose={() => setSheetOpen(false)}
        onSaved={(habit) => {
          setHabits((current) => {
            const exists = current.some((item) => item.id === habit.id)
            return exists ? current.map((item) => (item.id === habit.id ? habit : item)) : [...current, habit]
          })
          setSheetOpen(false)
        }}
        onArchived={(id) => {
          setHabits((current) => current.filter((item) => item.id !== id))
          setSheetOpen(false)
        }}
      />
    </>
  )
}

function HabitSheet({
  open,
  habit,
  ownerId,
  canAddComidas,
  onClose,
  onSaved,
  onArchived,
}: {
  open: boolean
  habit: Habit | null
  ownerId: string
  canAddComidas: boolean
  onClose: () => void
  onSaved: (habit: Habit) => void
  onArchived: (id: string) => void
}) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('seedling')
  const [days, setDays] = useState<Weekday[]>([...ALL_DAYS])
  const [source, setSource] = useState<HabitSource | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    const nextDays = habit ? normalizeDays(habit.daysOfWeek) : [...ALL_DAYS]
    setName(habit?.name ?? '')
    setIcon(habit?.iconName || 'seedling')
    setDays(nextDays.length > 0 ? nextDays : [...ALL_DAYS])
    setSource(habit?.source ?? null)
    setError('')
    setSaving(false)
  }, [open, habit])

  function toggleDay(index: Weekday) {
    setDays((current) => {
      if (current.includes(index)) {
        if (current.length === 1) return current
        return current.filter((day) => day !== index)
      }
      return normalizeDays([...current, index])
    })
  }

  async function save(options?: { asComidas?: boolean }) {
    const asComidas = Boolean(options?.asComidas) || source === COMIDAS_HABIT_SOURCE
    const trimmed = (asComidas && !habit ? COMIDAS_HABIT_NAME : name).trim()
    const chosen = normalizeDays(days)
    const nextIcon = asComidas && !habit ? COMIDAS_HABIT_ICON : icon
    const nextSource: HabitSource | null = asComidas ? COMIDAS_HABIT_SOURCE : habit?.source ?? null
    if (!trimmed || chosen.length === 0 || saving) return
    setSaving(true)
    setError('')
    if (habit) {
      const { data, error: saveError } = await supabase
        .from('habits')
        .update({ name: trimmed, icon_name: nextIcon, days_of_week: chosen })
        .eq('id', habit.id)
        .select(HABIT_SELECT)
        .single()
      setSaving(false)
      if (saveError || !data) {
        setError(saveError?.message ?? 'No se pudo guardar el hábito.')
        return
      }
      onSaved(mapHabit(data))
      return
    }
    const { data, error: saveError } = await supabase
      .from('habits')
      .insert({
        owner_id: ownerId,
        name: trimmed,
        icon_name: nextIcon,
        days_of_week: chosen,
        ...(nextSource === COMIDAS_HABIT_SOURCE ? { source: 'comidas' as const } : {}),
      })
      .select(HABIT_SELECT)
      .single()
    setSaving(false)
    if (saveError || !data) {
      setError(saveError?.message ?? 'No se pudo guardar el hábito.')
      return
    }
    onSaved(mapHabit(data))
  }

  async function archive() {
    if (!habit || saving) return
    setSaving(true)
    setError('')
    const { error: saveError } = await supabase.from('habits').update({ archived: true }).eq('id', habit.id)
    setSaving(false)
    if (saveError) {
      setError(saveError.message)
      return
    }
    onArchived(habit.id)
  }

  return (
    <Sheet
      open={open}
      title={habit ? 'Editar hábito' : 'Nuevo hábito'}
      onClose={onClose}
      footer={
        <Button type="button" onClick={() => void save()} disabled={saving || name.trim().length === 0}>
          <span className="inline-flex items-center justify-center gap-2">
            <AppIcon name="check" /> Guardar
          </span>
        </Button>
      }
    >
      {!habit && canAddComidas ? (
        <button
          type="button"
          disabled={saving}
          onClick={() => void save({ asComidas: true })}
          className="mb-4 flex min-h-11 w-full items-center gap-3 rounded-2xl border-2 border-azul bg-salvia-claro px-3 text-left"
        >
          <span className="grid h-10 w-10 place-items-center rounded-full bg-card text-mostaza-ink">
            <AppIcon name={COMIDAS_HABIT_ICON} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-title">{COMIDAS_HABIT_NAME}</span>
            <span className="block text-xs font-semibold text-muted">Se tilda solo cuando cargás una comida</span>
          </span>
          <span className="inline-flex items-center rounded-2xl bg-card px-2 py-0.5 text-xs font-semibold text-mostaza-ink">
            automático
          </span>
        </button>
      ) : null}
      <label className="mb-3 block text-sm font-bold">
        <span className="mb-1 block text-muted">Nombre</span>
        <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} className={inputClass} placeholder="Tomar agua" />
      </label>
      <p className="mb-2 text-sm font-bold text-muted">Ícono</p>
      <IconPicker value={icon} onChange={setIcon} layout="grid" />
      <p className="mb-2 mt-4 text-sm font-bold text-muted">Días</p>
      <div className="flex justify-between gap-1">
        {WEEKDAYS.map((day) => {
          const on = days.includes(day.index)
          return (
            <button
              key={day.index}
              type="button"
              aria-pressed={on}
              aria-label={day.name}
              onClick={() => toggleDay(day.index)}
              className={`grid h-11 w-11 place-items-center rounded-2xl text-sm font-semibold ${on ? 'border-[1.5px] border-tinta bg-mostaza text-tinta' : 'bg-sand text-muted'}`}
            >
              {day.label}
            </button>
          )
        })}
      </div>
      <p className="mt-2 text-sm font-semibold text-muted">Elegí al menos un día.</p>
      {habit ? (
        <button type="button" onClick={() => void archive()} disabled={saving} className="mt-4 min-h-11 w-full rounded-2xl border-2 border-line text-base font-semibold text-tinta">
          Archivar
        </button>
      ) : null}
      {error ? <p className="mt-3 text-sm font-bold text-tinta">{error}</p> : null}
    </Sheet>
  )
}
