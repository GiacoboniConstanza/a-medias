import { describe, expect, it } from 'vitest'
import { householdDebt, type DebtTransfer } from './debt.ts'
import { formatMoney } from './format.ts'
import { splitByPercents } from './split.ts'
import { debtHelpFilledLines, splitHelpCards } from './split-help.ts'
import { debtBreakdownView } from './debt-breakdown.ts'

const coty = 'coty'
const maru = 'maru'

function transfer(
  partial: Partial<DebtTransfer> & Pick<DebtTransfer, 'fromId' | 'toId' | 'amount' | 'period'>,
): DebtTransfer {
  return { settlementId: null, closedAt: null, ...partial }
}

describe('split-help · saldo', () => {
  it('con datos: nombre y montos reales, sin llaves', () => {
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-12-01',
      transfers: [transfer({ fromId: coty, toId: maru, amount: 50_000, period: '2026-12-01' })],
      split: splitByPercents(
        100_000,
        [
          { id: coty, name: 'Coty', percent: 50, paid: 80_000 },
          { id: maru, name: 'Maru', percent: 50, paid: 20_000 },
        ],
        false,
      ),
      monthSettled: false,
    })
    const cards = splitHelpCards('Maru', {
      meId: coty,
      monthLabel: 'diciembre',
      debt,
    })
    const text = (cards[1]?.breakdown ?? []).map((line) => line.text).join('\n')
    expect(text).toContain('Maru')
    expect(text).toContain(formatMoney(50_000))
    expect(text).not.toMatch(/\{[a-z_]+\}/)
  })

  it('sin datos: prosa genérica sin llaves', () => {
    const cards = splitHelpCards(null, null)
    const saldo = cards[1]
    expect(saldo?.body).toBeTruthy()
    expect(saldo?.breakdown).toBeUndefined()
    expect(saldo?.body).toContain('tu compañera')
    expect(saldo?.body).not.toMatch(/\{[a-z_]+\}/)
  })

  it('debtHelpFilledLines no deja marcadores', () => {
    const debt = householdDebt({
      meId: coty,
      partnerId: maru,
      month: '2026-03-01',
      transfers: [],
      split: splitByPercents(
        0,
        [
          { id: coty, name: 'Coty', percent: 50, paid: 0 },
          { id: maru, name: 'Maru', percent: 50, paid: 0 },
        ],
        false,
      ),
      monthSettled: false,
    })
    const view = debtBreakdownView({
      meId: coty,
      monthLabel: 'marzo',
      partnerName: 'Maru',
      debt,
    })
    const text = debtHelpFilledLines(view)
      .map((line) => line.text)
      .join('\n')
    expect(text).not.toMatch(/\{[a-z_]+\}/)
  })
})
