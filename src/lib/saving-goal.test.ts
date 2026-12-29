import { describe, expect, it } from 'vitest'
import { formatMoney } from './format.ts'
import {
  savingGoalSettingsSubtitle,
  savingGoalStatus,
  type MonthlySavingGoal,
} from './saving-goal.ts'

const baseGoal = (partial: Partial<MonthlySavingGoal> = {}): MonthlySavingGoal => ({
  userId: 'coty',
  enabled: true,
  mode: 'percent',
  value: 15,
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...partial,
})

describe('savingGoalStatus', () => {
  it('desactivada o null → isEnabled false', () => {
    expect(savingGoalStatus(null, 100_000, 10_000).isEnabled).toBe(false)
    expect(savingGoalStatus(baseGoal({ enabled: false }), 100_000, 10_000).isEnabled).toBe(false)
  })

  it('modo fijo usa value como meta', () => {
    const status = savingGoalStatus(baseGoal({ mode: 'fixed', value: 30_000 }), 200_000, 12_000)
    expect(status.targetAmount).toBe(30_000)
    expect(status.savedAmount).toBe(12_000)
    expect(status.remaining).toBe(18_000)
    expect(status.percent).toBe(40)
    expect(status.barPercent).toBe(40)
    expect(status.isMet).toBe(false)
    expect(status.missingBaseSalary).toBe(false)
  })

  it('modo percent calcula target desde el sueldo base', () => {
    const status = savingGoalStatus(baseGoal({ mode: 'percent', value: 15 }), 1_000_000, 50_000)
    expect(status.targetAmount).toBe(150_000)
    expect(status.percent).toBe(33)
    expect(status.remaining).toBe(100_000)
  })

  it('modo percent sin sueldo base → target 0 y missingBaseSalary', () => {
    const status = savingGoalStatus(baseGoal({ mode: 'percent', value: 10 }), 0, 5_000)
    expect(status.targetAmount).toBe(0)
    expect(status.missingBaseSalary).toBe(true)
    expect(status.percent).toBe(0)
    expect(status.isMet).toBe(false)
  })

  it('cumplida cuando saved >= target', () => {
    const status = savingGoalStatus(baseGoal({ mode: 'fixed', value: 20_000 }), 0, 20_000)
    expect(status.isMet).toBe(true)
    expect(status.percent).toBe(100)
    expect(status.barPercent).toBe(100)
    expect(status.remaining).toBe(0)
  })

  it('superada > 100% mantiene percent real y barPercent en 100', () => {
    const status = savingGoalStatus(baseGoal({ mode: 'fixed', value: 10_000 }), 0, 25_000)
    expect(status.isMet).toBe(true)
    expect(status.percent).toBe(250)
    expect(status.barPercent).toBe(100)
  })

  it('ahorro neto negativo no baja de 0 en la barra', () => {
    const status = savingGoalStatus(baseGoal({ mode: 'fixed', value: 10_000 }), 0, -4_000)
    expect(status.savedAmount).toBe(0)
    expect(status.percent).toBe(0)
    expect(status.barPercent).toBe(0)
    expect(status.isMet).toBe(false)
  })
})

describe('savingGoalSettingsSubtitle', () => {
  it('Desactivada / % / monto fijo', () => {
    expect(savingGoalSettingsSubtitle(null)).toBe('Desactivada')
    expect(savingGoalSettingsSubtitle(baseGoal({ enabled: false }))).toBe('Desactivada')
    expect(savingGoalSettingsSubtitle(baseGoal({ mode: 'percent', value: 15 }))).toBe('15% del sueldo')
    expect(savingGoalSettingsSubtitle(baseGoal({ mode: 'fixed', value: 300_000 }))).toBe(
      `${formatMoney(300_000)} / mes`,
    )
  })
})
