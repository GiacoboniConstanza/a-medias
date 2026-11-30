import { describe, expect, it } from 'vitest'
import {
  breakdownMatchesDebt,
  debtBreakdownView,
  debtHelpTemplateLines,
  debtSheetPhrase,
  formatDebtSubtotalSum,
} from './debt-breakdown.ts'
import { householdDebt, type DebtTransfer, type HouseholdDebt } from './debt.ts'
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

/** Maru primero para que el redondeo deje su 50% en 241.098,30. */
function split50MaruFirst(total: number, cotyPaid: number, maruPaid: number) {
  return splitByPercents(
    total,
    [
      { id: maru, name: 'Maru', percent: 50, paid: maruPaid },
      { id: coty, name: 'Coty', percent: 50, paid: cotyPaid },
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

  it('diciembre: transferencias, compartidos 50% y saldo final estructurado', () => {
    const sent = 699_026.95
    const sharedTotal = 482_196.61
    const maruPaid = 136_570
    const cotyPaid = 345_626.61
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: sent, period: '2026-12-01' })],
      split: split50MaruFirst(sharedTotal, cotyPaid, maruPaid),
      monthSettled: false,
    })

    expect(debt.sent).toBe(699_026.95)
    expect(debt.received).toBe(0)
    expect(debt.sharedTotal).toBe(482_196.61)
    expect(debt.partnerPercent).toBe(50)
    expect(debt.partnerShare).toBe(241_098.3)
    expect(debt.partnerPaid).toBe(136_570)
    expect(debt.transfersPart).toBe(699_026.95)
    expect(debt.sharedPart).toBe(104_528.3)
    expect(debt.signed).toBe(803_555.25)
    expect(debt.amount).toBe(803_555.25)
    expect(breakdownMatchesDebt(debt)).toBe(true)

    const view = debtBreakdownView({
      meId: coty,
      monthLabel: 'diciembre',
      partnerName: 'Maru',
      debt,
    })

    expect(view.title).toBe('Cómo calculamos el saldo de diciembre con Maru')
    expect(view.transfers.rows).toEqual([
      { label: 'Le pasaste', sign: '+', amount: 699_026.95 },
      { label: 'Te pasó', sign: '−', amount: 0 },
    ])
    expect(view.transfers.subtotal).toBe(699_026.95)
    expect(view.transfers.note).toBe('sin contar devoluciones ni meses ya saldados')
    expect(view.shared.note).toBe(`(total: ${formatMoney(482_196.61)})`)
    expect(view.shared.rows).toEqual([
      { label: 'Le tocaba a Maru (50%)', sign: '+', amount: 241_098.3 },
      { label: 'Pagó Maru', sign: '−', amount: 136_570 },
    ])
    expect(view.shared.subtotal).toBe(104_528.3)
    expect(view.sumText).toBe(`${formatMoney(699_026.95)} + ${formatMoney(104_528.3)}`)
    expect(view.total).toBe(803_555.25)
    expect(view.phrase).toBe(`Maru te debe ${formatMoney(803_555.25)}.`)
  })

  it('el saldo final del desglose es igual al saldo de la tarjeta', () => {
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 60_000, period: '2026-12-01' })],
      split: split50(40_000, 0, 40_000),
      monthSettled: false,
    })
    expect(breakdownMatchesDebt(debt)).toBe(true)
    const view = debtBreakdownView({
      meId: coty,
      monthLabel: 'diciembre',
      partnerName: 'Maru',
      debt,
    })
    expect(view.total).toBe(debt.amount)
    expect(view.signed).toBe(debt.signed)
    expect(view.sumText).toBe(formatDebtSubtotalSum(debt.transfersPart, debt.sharedPart))
    expect(view.sumText).toBe(`${formatMoney(60_000)} − ${formatMoney(20_000)}`)
  })

  it('frase para saldo >0, <0 y =0', () => {
    const positive: HouseholdDebt = {
      ...householdDebt({
        meId: coty,
        partnerId: maru,
        month: '2026-12-01',
        transfers: [transfer({ fromId: coty, toId: maru, amount: 10_000, period: '2026-12-01' })],
        split: split50(0, 0, 0),
        monthSettled: false,
      }),
    }
    expect(debtSheetPhrase(coty, 'Maru', positive)).toBe(`Maru te debe ${formatMoney(10_000)}.`)

    const negative = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: maru, toId: coty, amount: 25_000, period: '2026-12-01' })],
      split: split50(0, 0, 0),
      monthSettled: false,
    })
    expect(debtSheetPhrase(coty, 'Maru', negative)).toBe(`Le debés ${formatMoney(25_000)} a Maru.`)

    const even = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [],
      split: split50(10_000, 5_000, 5_000),
      monthSettled: false,
    })
    expect(debtSheetPhrase(coty, 'Lucía', even)).toBe('Están a mano.')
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
    const view = debtBreakdownView({
      meId: coty,
      monthLabel: 'diciembre',
      partnerName: 'Maru',
      debt,
    })
    expect(view.shared.note).toBe('mes saldado')
    expect(view.shared.subtotal).toBe(0)
    expect(view.total).toBe(60_000)
    expect(view.phrase).toBe(`Maru te debe ${formatMoney(60_000)}.`)
  })
})
