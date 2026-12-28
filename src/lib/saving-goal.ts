import { formatMoney } from './format.ts'

export type SavingGoalMode = 'percent' | 'fixed'

export type MonthlySavingGoal = {
  userId: string
  enabled: boolean
  mode: SavingGoalMode
  value: number
  updatedAt: string
}

export type SavingGoalStatus = {
  isEnabled: boolean
  mode: SavingGoalMode | null
  value: number
  targetAmount: number
  savedAmount: number
  remaining: number
  percent: number
  barPercent: number
  isMet: boolean
  missingBaseSalary: boolean
}

/** Estado de la meta del mes activo a partir del sueldo base y del ahorro neto. */
export function savingGoalStatus(
  goal: MonthlySavingGoal | null,
  baseSalary: number,
  savedThisMonth: number,
): SavingGoalStatus {
  const savedAmount = Math.max(0, savedThisMonth)

  if (!goal || !goal.enabled) {
    return {
      isEnabled: false,
      mode: goal?.mode ?? null,
      value: goal?.value ?? 0,
      targetAmount: 0,
      savedAmount,
      remaining: 0,
      percent: 0,
      barPercent: 0,
      isMet: false,
      missingBaseSalary: false,
    }
  }

  let targetAmount = 0
  let missingBaseSalary = false

  if (goal.mode === 'fixed') {
    targetAmount = goal.value
  } else if (baseSalary > 0) {
    targetAmount = Math.round((baseSalary * goal.value) / 100)
  } else {
    targetAmount = 0
    missingBaseSalary = true
  }

  const remaining = Math.max(0, targetAmount - savedAmount)
  const percent = targetAmount > 0 ? Math.round((savedAmount / targetAmount) * 100) : 0
  const barPercent = Math.min(100, Math.max(0, percent))
  const isMet = targetAmount > 0 && savedAmount >= targetAmount

  return {
    isEnabled: true,
    mode: goal.mode,
    value: goal.value,
    targetAmount,
    savedAmount,
    remaining,
    percent,
    barPercent,
    isMet,
    missingBaseSalary,
  }
}

/** Subtítulo corto para la fila de Ajustes. */
export function savingGoalSettingsSubtitle(goal: MonthlySavingGoal | null): string {
  if (!goal || !goal.enabled) return 'Desactivada'
  if (goal.mode === 'percent') return `${goal.value}% del sueldo`
  return `${formatMoney(goal.value)} / mes`
}
