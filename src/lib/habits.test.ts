import { describe, expect, it } from 'vitest'
import {
  COMIDAS_HABIT_SOURCE,
  habitsForDay,
  isHabitDoneOn,
  isScheduledOn,
  sproutStage,
  todayCounterLabel,
  todayProgress,
  visibleHabits,
  weekCounter,
  weekCounterLabel,
  weekSnapshots,
  weekdayIndex,
  type Habit,
} from './habits.ts'

const wednesday = new Date(2026, 9, 28)
const tuesday = new Date(2026, 9, 27)
const monday = new Date(2026, 9, 26)

function habit(id: string, daysOfWeek: number[], archived = false, source: Habit['source'] = null): Habit {
  return { id, name: id, iconName: 'seedling', daysOfWeek, archived, source }
}

describe('hábitos del día según los días elegidos', () => {
  const water = habit('agua', [0, 2])

  it('el miércoles es el día 2 y entra si está elegido', () => {
    expect(weekdayIndex(wednesday)).toBe(2)
    expect(weekdayIndex(monday)).toBe(0)
    expect(isScheduledOn(water.daysOfWeek, wednesday)).toBe(true)
    expect(isScheduledOn(water.daysOfWeek, tuesday)).toBe(false)
  })

  it('hoy solo lista los activos que caen en ese día', () => {
    const habits = [water, habit('martes', [1]), habit('archivo', [2], true)]
    expect(habitsForDay(habits, wednesday).map((item) => item.id)).toEqual(['agua'])
    expect(habitsForDay(habits, tuesday).map((item) => item.id)).toEqual(['martes'])
  })
})

describe('contador de hábitos', () => {
  const habits = [habit('a', [2]), habit('b', [2]), habit('c', [2]), habit('d', [2]), habit('e', [2]), habit('lunes', [0])]
  const checks = [
    { habitId: 'a', day: '2026-10-28' },
    { habitId: 'b', day: '2026-10-28' },
    { habitId: 'c', day: '2026-10-28' },
    { habitId: 'lunes', day: '2026-10-26' },
  ]

  it('cuenta 3 de 5 en el día, sin los de otro día', () => {
    expect(todayProgress(habits, checks, wednesday)).toEqual({ done: 3, total: 5 })
    expect(todayCounterLabel(3, 5)).toBe('3 de 5')
  })

  it('en la semana cuenta los días con algún hábito cumplido', () => {
    const days = weekSnapshots(
      [habit('a', [0, 1, 2]), habit('b', [0, 1, 2])],
      [
        { habitId: 'a', day: '2026-10-26' },
        { habitId: 'b', day: '2026-10-26' },
        { habitId: 'a', day: '2026-10-28' },
      ],
      monday,
      wednesday,
    )
    const counter = weekCounter(days)
    expect(counter).toEqual({ touched: 2, elapsed: 3 })
    expect(weekCounterLabel(counter.touched, counter.elapsed)).toBe('2 de 3 días')
  })
})

describe('etapa del brote', () => {
  it('el día que viene es una maceta vacía y el día en cero es semilla', () => {
    expect(sproutStage(0, 5, 'future')).toBe('empty')
    expect(sproutStage(3, 5, 'future')).toBe('empty')
    expect(sproutStage(0, 0, 'today')).toBe('empty')
    expect(sproutStage(0, 5, 'past')).toBe('seed')
    expect(sproutStage(0, 5, 'today')).toBe('seed')
  })

  it('crece según la parte cumplida: brote, mediana y planta', () => {
    expect(sproutStage(1, 5, 'today')).toBe('sprout')
    expect(sproutStage(3, 5, 'today')).toBe('medium')
    expect(sproutStage(4, 5, 'today')).toBe('grown')
    expect(sproutStage(5, 5, 'today')).toBe('grown')
  })
})

describe('hábito automático de comidas (H3 y H4)', () => {
  const meals = habit('comidas', [0, 1, 2, 3, 4, 5, 6], false, COMIDAS_HABIT_SOURCE)
  const water = habit('agua', [2])

  it('H3: con Comidas apagado se oculta y no cuenta', () => {
    expect(visibleHabits([meals, water], ['habitos']).map((item) => item.id)).toEqual(['agua'])
    expect(visibleHabits([meals, water], ['habitos', 'comidas']).map((item) => item.id)).toEqual(['comidas', 'agua'])
    expect(todayProgress([meals, water], [], wednesday, ['2026-10-28'])).toEqual({ done: 1, total: 2 })
    expect(todayProgress(visibleHabits([meals, water], ['habitos']), [], wednesday, ['2026-10-28'])).toEqual({
      done: 0,
      total: 1,
    })
  })

  it('H4: sin comida no suma al total ni baja el brote', () => {
    expect(isHabitDoneOn(meals, [], '2026-10-28', [])).toBe(false)
    expect(todayProgress([meals, water], [], wednesday, [])).toEqual({ done: 0, total: 1 })
    expect(todayProgress([meals], [], wednesday, [])).toEqual({ done: 0, total: 0 })
    const days = weekSnapshots([meals], [], monday, wednesday, [])
    expect(days.slice(0, 3).map((day) => day.scheduled)).toEqual([0, 0, 0])
    expect(weekCounter(days)).toEqual({ touched: 0, elapsed: 0 })
    expect(sproutStage(days[2]!.done, days[2]!.scheduled, days[2]!.when)).toBe('empty')
  })

  it('H4: con comida suma a hecho y a total ese día', () => {
    expect(isHabitDoneOn(meals, [], '2026-10-28', ['2026-10-28'])).toBe(true)
    expect(todayProgress([meals, water], [{ habitId: 'agua', day: '2026-10-28' }], wednesday, ['2026-10-28'])).toEqual({
      done: 2,
      total: 2,
    })
    const days = weekSnapshots([meals], [], monday, wednesday, ['2026-10-26', '2026-10-28'])
    expect(days[0]).toMatchObject({ done: 1, scheduled: 1 })
    expect(days[1]).toMatchObject({ done: 0, scheduled: 0 })
    expect(days[2]).toMatchObject({ done: 1, scheduled: 1 })
    expect(weekCounter(days)).toEqual({ touched: 2, elapsed: 2 })
  })
})
