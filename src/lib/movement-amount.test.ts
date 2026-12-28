import { describe, expect, it } from 'vitest'
import { expenseCountsAsOutflow, expenseDisplaySigned, expenseFlowSigned } from './movement-amount.ts'

describe('signo de gastos vs. totales', () => {
  it('muestra − cuando el gasto salió de mi billetera', () => {
    expect(expenseDisplaySigned(59_900)).toBe(-59_900)
    expect(expenseDisplaySigned(100, true)).toBe(-100)
  })

  it('D1: compartido pagado por otro sin signo −', () => {
    expect(expenseDisplaySigned(80_000, false)).toBeNull()
  })

  it('solo cuenta en Salió si lo pagué yo', () => {
    expect(expenseCountsAsOutflow(true)).toBe(true)
    expect(expenseCountsAsOutflow(false)).toBe(false)
    expect(expenseFlowSigned(59_900, true)).toBe(-59_900)
    expect(expenseFlowSigned(59_900, false)).toBeNull()
  })
})
