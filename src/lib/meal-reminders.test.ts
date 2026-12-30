import { describe, expect, it } from 'vitest'
import {
  initialMealTypeFromNav,
  mealReminderCopy,
  mealReminderUrl,
  MEAL_REMINDER_DEFAULT_TIMES,
  mergeMealReminderSlots,
  shouldOmitMealReminder,
  isValidMealReminderTime,
} from './meal-reminders.ts'

describe('mealReminderCopy', () => {
  it('usa los textos aprobados con concordancia', () => {
    expect(mealReminderCopy('desayuno')).toEqual({
      title: '¿Cargaste el desayuno?',
      body: 'Tocá para anotarlo.',
    })
    expect(mealReminderCopy('almuerzo')).toEqual({
      title: '¿Cargaste el almuerzo?',
      body: 'Tocá para anotarlo.',
    })
    expect(mealReminderCopy('merienda')).toEqual({
      title: '¿Cargaste la merienda?',
      body: 'Tocá para anotarla.',
    })
    expect(mealReminderCopy('cena')).toEqual({
      title: '¿Cargaste la cena?',
      body: 'Tocá para anotarla.',
    })
    expect(mealReminderCopy('snack')).toEqual({
      title: '¿Cargaste alguna colación?',
      body: 'Tocá para anotarla.',
    })
  })
})

describe('mealReminderUrl', () => {
  it('abre Agregar con el momento en la query', () => {
    expect(mealReminderUrl('almuerzo')).toBe('/comidas/agregar?momento=almuerzo')
    expect(mealReminderUrl('snack')).toBe('/comidas/agregar?momento=snack')
  })
})

describe('mergeMealReminderSlots', () => {
  it('rellena defaults apagados sin pisar lo guardado', () => {
    const slots = mergeMealReminderSlots([
      { id: '1', mealType: 'almuerzo', localTime: '14:15', active: true },
    ])
    expect(slots).toHaveLength(5)
    expect(slots.find((slot) => slot.mealType === 'almuerzo')).toMatchObject({
      localTime: '14:15',
      active: true,
      saved: true,
      id: '1',
    })
    expect(slots.find((slot) => slot.mealType === 'desayuno')).toMatchObject({
      localTime: MEAL_REMINDER_DEFAULT_TIMES.desayuno,
      active: false,
      saved: false,
    })
    expect(slots.find((slot) => slot.mealType === 'snack')).toMatchObject({
      localTime: '17:00',
      active: false,
      saved: false,
    })
  })

  it('no inventa filas cuando la lista viene vacía: todo default apagado', () => {
    const slots = mergeMealReminderSlots([])
    expect(slots.every((slot) => !slot.active && !slot.saved)).toBe(true)
    expect(slots.map((slot) => slot.localTime)).toEqual([
      '09:00',
      '13:30',
      '17:30',
      '21:30',
      '17:00',
    ])
  })
})

describe('shouldOmitMealReminder', () => {
  it('omite si ya hay comida anotada en ese momento', () => {
    expect(
      shouldOmitMealReminder({
        mealType: 'almuerzo',
        comidasEnabled: true,
        alreadyLogged: true,
      }),
    ).toBe(true)
  })

  it('omite si falla meals o user_modules, o el momento no es válido', () => {
    expect(
      shouldOmitMealReminder({
        mealType: 'almuerzo',
        comidasEnabled: true,
        alreadyLogged: false,
        mealsQueryFailed: true,
      }),
    ).toBe(true)
    expect(
      shouldOmitMealReminder({
        mealType: 'almuerzo',
        comidasEnabled: true,
        alreadyLogged: false,
        moduleQueryFailed: true,
      }),
    ).toBe(true)
    expect(
      shouldOmitMealReminder({
        mealType: 'brunch',
        comidasEnabled: true,
        alreadyLogged: false,
      }),
    ).toBe(true)
    expect(
      shouldOmitMealReminder({
        mealType: null,
        comidasEnabled: true,
        alreadyLogged: false,
      }),
    ).toBe(true)
  })

  it('omite si Comidas no está habilitado o alreadyLogged es desconocido', () => {
    expect(
      shouldOmitMealReminder({
        mealType: 'cena',
        comidasEnabled: false,
        alreadyLogged: false,
      }),
    ).toBe(true)
    expect(
      shouldOmitMealReminder({
        mealType: 'cena',
        comidasEnabled: true,
        alreadyLogged: null,
      }),
    ).toBe(true)
  })

  it('no omite cuando el módulo está prendido, el momento vale y no hay anotación', () => {
    expect(
      shouldOmitMealReminder({
        mealType: 'merienda',
        comidasEnabled: true,
        alreadyLogged: false,
      }),
    ).toBe(false)
  })
})

describe('initialMealTypeFromNav', () => {
  it('prioriza location.state sobre ?momento= y el fallback', () => {
    expect(
      initialMealTypeFromNav({
        stateMealType: 'cena',
        queryMomento: 'desayuno',
        fallback: 'almuerzo',
      }),
    ).toBe('cena')
    expect(
      initialMealTypeFromNav({
        stateMealType: null,
        queryMomento: 'snack',
        fallback: 'almuerzo',
      }),
    ).toBe('snack')
    expect(
      initialMealTypeFromNav({
        stateMealType: 'x',
        queryMomento: 'nope',
        fallback: 'merienda',
      }),
    ).toBe('merienda')
  })
})

describe('isValidMealReminderTime', () => {
  it('acepta HH:MM válidos y rechaza vacíos o inválidos', () => {
    expect(isValidMealReminderTime('09:00')).toBe(true)
    expect(isValidMealReminderTime('23:59')).toBe(true)
    expect(isValidMealReminderTime('')).toBe(false)
    expect(isValidMealReminderTime('25:00')).toBe(false)
    expect(isValidMealReminderTime('9:00')).toBe(false)
  })
})
