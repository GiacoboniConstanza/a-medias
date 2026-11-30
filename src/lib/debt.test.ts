import { describe, expect, it } from 'vitest'
import { debtPhrase, householdDebt, type DebtTransfer } from './debt.ts'
import { splitByPercents, type SplitResult } from './split.ts'

const coty = 'coty'
const maru = 'maru'

function transfer(
  partial: Partial<DebtTransfer> & Pick<DebtTransfer, 'fromId' | 'toId' | 'amount' | 'period'>,
): DebtTransfer {
  return {
    settlementId: null,
    closedAt: null,
    ...partial,
  }
}

function split50(
  total: number,
  cotyPaid: number,
  maruPaid: number,
): SplitResult {
  return splitByPercents(
    total,
    [
      { id: coty, name: 'Coty', percent: 50, paid: cotyPaid },
      { id: maru, name: 'Maru', percent: 50, paid: maruPaid },
    ],
    false,
  )
}

describe('householdDebt', () => {
  it('dic 2026: Coty→Maru 649.026,95 + compartidos → Maru debe 742.801,45', () => {
    const split = split50(380_549, 380_549 - 96_500, 96_500)
    expect(split.rows.find((r) => r.id === maru)?.share).toBe(190_274.5)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 649_026.95, period: '2026-12-01' })],
      split,
      monthSettled: false,
    })
    expect(debt.transfersPart).toBe(649_026.95)
    expect(debt.sharedPart).toBe(190_274.5 - 96_500)
    expect(debt.amount).toBe(742_801.45)
    expect(debt.debtorId).toBe(maru)
    expect(debt.creditorId).toBe(coty)
    expect(debt.even).toBe(false)
    expect(debtPhrase(coty, 'Maru', debt)).toBe('Maru te debe $ 742.801,45')
  })

  it('Coty pasa 60k, Maru paga compartido 40k 50/50 → Maru debe 40k', () => {
    const split = split50(40_000, 0, 40_000)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 60_000, period: '2026-12-01' })],
      split,
      monthSettled: false,
    })
    expect(debt.transfersPart).toBe(60_000)
    expect(debt.sharedPart).toBe(-20_000)
    expect(debt.amount).toBe(40_000)
    expect(debt.debtorId).toBe(maru)
    expect(debt.creditorId).toBe(coty)
  })

  it('netea por devolución en sentido contrario', () => {
    const split = split50(0, 0, 0)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [
        transfer({ fromId: coty, toId: maru, amount: 100_000, period: '2026-11-01' }),
        transfer({ fromId: maru, toId: coty, amount: 40_000, period: '2026-12-01' }),
      ],
      split,
      monthSettled: false,
    })
    expect(debt.transfersPart).toBe(60_000)
    expect(debt.amount).toBe(60_000)
    expect(debt.debtorId).toBe(maru)
  })

  it('settlementId no cuenta como deuda', () => {
    const split = split50(0, 0, 0)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [
        transfer({
          fromId: coty,
          toId: maru,
          amount: 50_000,
          period: '2026-12-01',
          settlementId: 's1',
        }),
      ],
      split,
      monthSettled: false,
    })
    expect(debt.transfersPart).toBe(0)
    expect(debt.even).toBe(true)
  })

  it('cerrada (closedAt) no cuenta', () => {
    const split = split50(0, 0, 0)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [
        transfer({
          fromId: coty,
          toId: maru,
          amount: 50_000,
          period: '2026-11-01',
          closedAt: '2026-12-01T12:00:00Z',
        }),
      ],
      split,
      monthSettled: false,
    })
    expect(debt.transfersPart).toBe(0)
    expect(debt.even).toBe(true)
  })

  it('period > mes no cuenta', () => {
    const split = split50(0, 0, 0)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-11-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 80_000, period: '2026-12-01' })],
      split,
      monthSettled: false,
    })
    expect(debt.transfersPart).toBe(0)
  })

  it('mes saldado → solo transferencias (sharedPart 0)', () => {
    const split = split50(40_000, 0, 40_000)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 60_000, period: '2026-12-01' })],
      split,
      monthSettled: true,
    })
    expect(debt.sharedPart).toBe(0)
    expect(debt.transfersPart).toBe(60_000)
    expect(debt.amount).toBe(60_000)
  })

  it('a mano', () => {
    const split = split50(10_000, 5_000, 5_000)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [],
      split,
      monthSettled: false,
    })
    expect(debt.even).toBe(true)
    expect(debt.amount).toBe(0)
    expect(debtPhrase(coty, 'Maru', debt)).toBe('Están a mano')
  })

  it('dirección invertida: Maru me pasó → yo debo', () => {
    const split = split50(0, 0, 0)
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: maru, toId: coty, amount: 25_000, period: '2026-12-01' })],
      split,
      monthSettled: false,
    })
    expect(debt.signed).toBe(-25_000)
    expect(debt.debtorId).toBe(coty)
    expect(debt.creditorId).toBe(maru)
    expect(debtPhrase(coty, 'Maru', debt)).toBe('Le debés a Maru $ 25.000,00')
  })

  it('sin compañera', () => {
    const split = splitByPercents(100, [{ id: coty, name: 'Coty', percent: 100, paid: 100 }], false)
    const debt = householdDebt({
      meId: coty,
      partnerId: null,
      month: '2026-12-01',
      transfers: [],
      split,
      monthSettled: false,
    })
    expect(debt.even).toBe(true)
    expect(debt.debtorId).toBeNull()
  })
})
