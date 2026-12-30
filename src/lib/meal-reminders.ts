import { argentinaISO, isMealType, MEAL_TYPES, type MealType } from './meals.ts'
import { clockMinutes } from './reminders.ts'

export const MEAL_REMINDER_DEFAULT_TIMES: Record<MealType, string> = {
  desayuno: '09:00',
  almuerzo: '13:30',
  merienda: '17:30',
  cena: '21:30',
  snack: '17:00',
}

export type MealReminderCopy = {
  title: string
  body: string
}

export type MealReminderRow = {
  id?: string
  mealType: MealType
  localTime: string
  active: boolean
}

export type MealReminderSlot = {
  mealType: MealType
  localTime: string
  active: boolean
  id?: string
  saved: boolean
}

const COPY: Record<MealType, MealReminderCopy> = {
  desayuno: { title: '¿Cargaste el desayuno?', body: 'Tocá para anotarlo.' },
  almuerzo: { title: '¿Cargaste el almuerzo?', body: 'Tocá para anotarlo.' },
  merienda: { title: '¿Cargaste la merienda?', body: 'Tocá para anotarla.' },
  cena: { title: '¿Cargaste la cena?', body: 'Tocá para anotarla.' },
  snack: { title: '¿Cargaste alguna colación?', body: 'Tocá para anotarla.' },
}

/** Textos del aviso push por momento. */
export function mealReminderCopy(mealType: MealType): MealReminderCopy {
  return COPY[mealType]
}

/** URL al tocar el aviso. location.state.mealType sigue teniendo prioridad en Agregar. */
export function mealReminderUrl(mealType: MealType): string {
  return `/comidas/agregar?momento=${mealType}`
}

export function isValidMealReminderTime(value: string): boolean {
  return clockMinutes(value) !== null
}

/**
 * Une filas guardadas con los cinco momentos. Los valores por defecto solo
 * rellenan momentos sin fila; nunca pisan lo guardado.
 */
export function mergeMealReminderSlots(rows: readonly MealReminderRow[]): MealReminderSlot[] {
  const byType = new Map<MealType, MealReminderRow>()
  for (const row of rows) {
    if (!isMealType(row.mealType)) continue
    byType.set(row.mealType, row)
  }
  return MEAL_TYPES.map((mealType) => {
    const saved = byType.get(mealType)
    if (!saved) {
      return {
        mealType,
        localTime: MEAL_REMINDER_DEFAULT_TIMES[mealType],
        active: false,
        saved: false,
      }
    }
    return {
      mealType,
      localTime: isValidMealReminderTime(saved.localTime)
        ? saved.localTime
        : MEAL_REMINDER_DEFAULT_TIMES[mealType],
      active: saved.active,
      id: saved.id,
      saved: true,
    }
  })
}

/**
 * D4: omitir si ese momento ya tiene algo anotado ese día (fecha AR),
 * si el momento no es válido, o si faltan datos.
 */
export function shouldOmitMealReminder(input: {
  mealType: string | null | undefined
  mealsQueryFailed?: boolean
  moduleQueryFailed?: boolean
  comidasEnabled?: boolean | null
  alreadyLogged?: boolean | null
}): boolean {
  if (input.mealsQueryFailed || input.moduleQueryFailed) return true
  if (input.comidasEnabled !== true) return true
  if (!input.mealType || !isMealType(input.mealType)) return true
  if (input.alreadyLogged === true) return true
  if (input.alreadyLogged == null) return true
  return false
}

/** Prioridad: location.state.mealType → ?momento= válido → mealTypeForContext. */
export function initialMealTypeFromNav(input: {
  stateMealType?: string | null
  queryMomento?: string | null
  fallback: MealType
}): MealType {
  if (input.stateMealType && isMealType(input.stateMealType)) return input.stateMealType
  if (input.queryMomento && isMealType(input.queryMomento)) return input.queryMomento
  return input.fallback
}

export function argentinaDateForReminder(now = new Date()): string {
  return argentinaISO(now)
}
