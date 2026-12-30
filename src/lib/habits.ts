import { todayISO } from './month.ts'

/** 0 es lunes y 6 es domingo. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export const WEEKDAYS: readonly { index: Weekday; label: string; name: string }[] = [
  { index: 0, label: 'L', name: 'Lunes' },
  { index: 1, label: 'M', name: 'Martes' },
  { index: 2, label: 'M', name: 'Miércoles' },
  { index: 3, label: 'J', name: 'Jueves' },
  { index: 4, label: 'V', name: 'Viernes' },
  { index: 5, label: 'S', name: 'Sábado' },
  { index: 6, label: 'D', name: 'Domingo' },
]

export const ALL_DAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6]

export type SproutStage = 'empty' | 'seed' | 'sprout' | 'medium' | 'grown'

/** Fuente de un hábito automático. Hoy solo comidas. */
export type HabitSource = 'comidas'

export const COMIDAS_HABIT_SOURCE: HabitSource = 'comidas'
export const COMIDAS_HABIT_NAME = 'Cargué mis comidas'
export const COMIDAS_HABIT_ICON = 'bowl-food'

export type Habit = {
  id: string
  name: string
  iconName: string
  daysOfWeek: number[]
  archived: boolean
  source: HabitSource | null
}

export type HabitCheck = {
  habitId: string
  day: string
}

function mealDaySet(mealDays: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  return mealDays instanceof Set ? mealDays : new Set(mealDays)
}

export function isComidasHabit(habit: Pick<Habit, 'source'>): boolean {
  return habit.source === COMIDAS_HABIT_SOURCE
}

/** Oculta hábitos automáticos cuyo módulo no está habilitado (H3). */
export function visibleHabits(habits: readonly Habit[], enabledModules: readonly string[]): Habit[] {
  return habits.filter((habit) => {
    if (isComidasHabit(habit)) return enabledModules.includes('comidas')
    return true
  })
}

export function hasActiveComidasHabit(habits: readonly Habit[]): boolean {
  return habits.some((habit) => isComidasHabit(habit) && !habit.archived)
}

export function isHabitDoneOn(
  habit: Habit,
  checks: readonly HabitCheck[],
  dayIso: string,
  mealDays: ReadonlySet<string> | readonly string[] = [],
): boolean {
  if (isComidasHabit(habit)) return mealDaySet(mealDays).has(dayIso)
  return checks.some((check) => check.habitId === habit.id && check.day === dayIso)
}

export function weekdayIndex(date: Date): Weekday {
  const js = date.getDay()
  return (js === 0 ? 6 : js - 1) as Weekday
}

export function isScheduledOn(daysOfWeek: readonly number[], date: Date): boolean {
  return daysOfWeek.includes(weekdayIndex(date))
}

export function habitsForDay(habits: readonly Habit[], date: Date): Habit[] {
  return habits.filter((habit) => !habit.archived && isScheduledOn(habit.daysOfWeek, date))
}

/**
 * Progreso del día.
 * H4: el hábito de comidas solo suma a hecho y a total si ese día hay comida;
 * si no está hecho, no entra en el total (sin castigo).
 */
export function todayProgress(
  habits: readonly Habit[],
  checks: readonly HabitCheck[],
  date: Date,
  mealDays: ReadonlySet<string> | readonly string[] = [],
): { done: number; total: number } {
  const iso = todayISO(date)
  const meals = mealDaySet(mealDays)
  const scheduled = habitsForDay(habits, date)
  let done = 0
  let total = 0
  for (const habit of scheduled) {
    if (isComidasHabit(habit)) {
      if (meals.has(iso)) {
        done += 1
        total += 1
      }
      continue
    }
    total += 1
    if (checks.some((check) => check.habitId === habit.id && check.day === iso)) done += 1
  }
  return { done, total }
}

export function todayCounterLabel(done: number, total: number): string {
  return `${done} de ${total}`
}

export function startOfWeek(date: Date): Date {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - weekdayIndex(start))
  return start
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  next.setDate(next.getDate() + days)
  return next
}

export type DayMoment = 'past' | 'today' | 'future'

export type DaySnapshot = {
  iso: string
  scheduled: number
  done: number
  when: DayMoment
}

export function weekSnapshots(
  habits: readonly Habit[],
  checks: readonly HabitCheck[],
  weekStart: Date,
  today: Date,
  mealDays: ReadonlySet<string> | readonly string[] = [],
): DaySnapshot[] {
  const todayIso = todayISO(today)
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index)
    const iso = todayISO(date)
    const progress = todayProgress(habits, checks, date, mealDays)
    const when: DayMoment = iso === todayIso ? 'today' : iso < todayIso ? 'past' : 'future'
    return { iso, scheduled: progress.total, done: progress.done, when }
  })
}

export function weekCounter(days: readonly DaySnapshot[]): { touched: number; elapsed: number } {
  const elapsed = days.filter((day) => day.when !== 'future' && day.scheduled > 0)
  return {
    touched: elapsed.filter((day) => day.done > 0).length,
    elapsed: elapsed.length,
  }
}

export function weekCounterLabel(touched: number, elapsed: number): string {
  return `${touched} de ${elapsed} días`
}

/** Día futuro o sin hábitos: maceta vacía. Sin cumplir: semilla. Después crece según lo cumplido. */
export function sproutStage(done: number, scheduled: number, when: DayMoment): SproutStage {
  if (when === 'future' || scheduled <= 0) return 'empty'
  if (done <= 0) return 'seed'
  const percent = (Math.min(done, scheduled) / scheduled) * 100
  if (percent < 25) return 'sprout'
  if (percent < 75) return 'medium'
  return 'grown'
}

export function weekTitle(weekStart: Date, today: Date): string {
  const current = todayISO(weekStart) === todayISO(startOfWeek(today))
  if (current) return 'Esta semana'
  const label = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' }).format(weekStart)
  return `Semana del ${label}`
}

export function normalizeDays(days: readonly number[]): Weekday[] {
  return [...new Set(days.filter((day): day is Weekday => day >= 0 && day <= 6 && Number.isInteger(day)))].sort((a, b) => a - b)
}
