import { describe, expect, it } from 'vitest'
import {
  breakdownMatchesDebt,
  debtBreakdownLines,
  debtHelpTemplateLines,
} from './debt-breakdown.ts'
import { householdDebt, type DebtTransfer } from './debt.ts'
import { formatMoney } from './format.ts'
import { splitByPercents } from './split.ts'

const coty = 'coty'
const maru = 'maru'

function transfer(
  partial: Partial<DebtTransfer> & Pick<DebtTransfer, 'fromId' | 'toId' | 'amount' | 'period'>,
): DebtTransfer {
  return { settlementId: null, closedAt: null, ...partial }
}

function split50(total: number, cotyPaid: number, maruPaid: number) {
  return splitByPercents(
    total,
    [
      { id: coty, name: 'Coty', percent: 50, paid: cotyPaid },
      { id: maru, name: 'Maru', percent: 50, paid: maruPaid },
    ],
    false,
  )
}

describe('desglose del saldo', () => {
  it('plantilla de ayuda con variables literales', () => {
    const text = debtHelpTemplateLines()
      .map((line) => line.text)
      .join('\n')
    expect(text).toContain('{mes}')
    expect(text).toContain('{otro_usuario}')
    expect(text).toContain('{transf_enviadas}')
    expect(text).toContain('{neto_transferencias}')
    expect(text).toContain('{dif_compartidos}')
    expect(text).toContain('{saldo_final}')
    expect(text).not.toMatch(/\bMaru\b|\bCoty\b/)
  })

  it('ejemplo 60k / 40k: saldo final = householdDebt y frase Maru te debe', () => {
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 60_000, period: '2026-12-01' })],
      split: split50(40_000, 0, 40_000),
      monthSettled: false,
    })
    expect(breakdownMatchesDebt(debt)).toBe(true)
    expect(debt.sent).toBe(60_000)
    expect(debt.received).toBe(0)
    expect(debt.partnerShare).toBe(20_000)
    expect(debt.partnerPaid).toBe(40_000)
    expect(debt.sharedPart).toBe(-20_000)
    expect(debt.signed).toBe(40_000)

    const lines = debtBreakdownLines({
      meId: coty,
      monthLabel: 'diciembre',
      partnerName: 'Maru',
      debt,
    })
    const joined = lines.map((line) => line.text).join('\n')
    expect(joined).toContain('Cómo calculamos el saldo de diciembre con Maru')
    expect(joined).toContain(`+ ${formatMoney(60_000)}`)
    expect(joined).toContain(`− ${formatMoney(0)}`)
    expect(joined).toContain(`Subtotal transferencias: ${formatMoney(60_000)}`)
    expect(joined).toContain(`total: ${formatMoney(40_000)}`)
    expect(joined).toContain('(50%)')
    expect(joined).toContain(`+ ${formatMoney(20_000)}`)
    expect(joined).toContain(`− ${formatMoney(40_000)}`)
    expect(joined).toContain(`Subtotal compartidos: ${formatMoney(-20_000)}`)
    expect(joined).toContain(
      `${formatMoney(60_000)} + (${formatMoney(-20_000)}) = ${formatMoney(40_000)}`,
    )
    expect(joined).toContain(`Maru te debe ${formatMoney(40_000)}`)
    expect(joined).not.toContain('Le debés')
    expect(joined).not.toContain('Están a mano')
    const equation = lines.find((line) => line.kind === 'equation')
    expect(equation?.bold).toBe(true)
  })

  it('caso negativo: yo debo', () => {
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: maru, toId: coty, amount: 25_000, period: '2026-12-01' })],
      split: split50(0, 0, 0),
      monthSettled: false,
    })
    expect(breakdownMatchesDebt(debt)).toBe(true)
    expect(debt.signed).toBe(-25_000)
    const lines = debtBreakdownLines({
      meId: coty,
      monthLabel: 'diciembre',
      partnerName: 'Maru',
      debt,
    })
    const conclusion = lines.find((line) => line.kind === 'conclusion')?.text
    expect(conclusion).toBe(`Le debés a Maru ${formatMoney(25_000)}`)
  })

  it('caso cero: a mano', () => {
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [],
      split: split50(10_000, 5_000, 5_000),
      monthSettled: false,
    })
    expect(breakdownMatchesDebt(debt)).toBe(true)
    expect(debt.even).toBe(true)
    const lines = debtBreakdownLines({
      meId: coty,
      monthLabel: 'diciembre',
      partnerName: 'Lucía',
      debt,
    })
    expect(lines.find((line) => line.kind === 'conclusion')?.text).toBe('Están a mano')
  })

  it('mes saldado: bloque compartidos en 0', () => {
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 60_000, period: '2026-12-01' })],
      split: split50(40_000, 0, 40_000),
      monthSettled: true,
    })
    expect(breakdownMatchesDebt(debt)).toBe(true)
    expect(debt.sharedPart).toBe(0)
    expect(debt.signed).toBe(60_000)
    const joined = debtBreakdownLines({
      meId: coty,
      monthLabel: 'diciembre',
      partnerName: 'Maru',
      debt,
    })
      .map((line) => line.text)
      .join('\n')
    expect(joined).toContain('mes saldado')
    expect(joined).toContain(`Subtotal compartidos: ${formatMoney(0)}`)
    expect(joined).toContain(`Maru te debe ${formatMoney(60_000)}`)
  })
})
