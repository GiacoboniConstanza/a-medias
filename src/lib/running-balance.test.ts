import { describe, expect, it } from 'vitest'
import { monthPocket } from './derive.ts'
import { normalizeMoney } from './format.ts'
import { homeAccountingCard } from './home-card.ts'
import {
  assignRunningBalances,
  compareMovementsChronological,
  latestRunningBalance,
  type RunningBalanceInput,
} from './running-balance.ts'
import { loanMonthEffect } from './transfers.ts'

const coty = 'coty'
const maru = 'maru'
const month = '2026-12-01'

function row(
  partial: Partial<RunningBalanceInput> & Pick<RunningBalanceInput, 'id' | 'spentOn' | 'flowSigned'>,
): RunningBalanceInput {
  return { isSalary: false, ...partial }
}

describe('saldo corrido del mes', () => {
  it('reconcilia el último saldo con Te quedan (homeAccountingCard.remaining)', () => {
    const base = 500_000
    const extras = 50_000
    const privateSpent = 20_000
    const sharedPaidByMe = 30_000
    const savedIn = 10_000
    const savedOut = 2_000
    const sent = 5_000
    const received = 1_000

    const rows: RunningBalanceInput[] = [
      row({ id: `sueldo-${month}`, spentOn: `${month.slice(0, 8)}01`, flowSigned: base, isSalary: true }),
      row({ id: 'extra-1', spentOn: '2026-12-03', flowSigned: extras }),
      row({ id: 'g-priv', spentOn: '2026-12-05', flowSigned: -privateSpent }),
      row({ id: 'g-shared-me', spentOn: '2026-12-07', flowSigned: -sharedPaidByMe }),
      row({ id: 'g-shared-maru', spentOn: '2026-12-08', flowSigned: null }),
      row({ id: 't-sent', spentOn: '2026-12-10', flowSigned: -sent }),
      row({ id: 't-recv', spentOn: '2026-12-12', flowSigned: received }),
      row({ id: 'ah-aporte', spentOn: '2026-12-15', flowSigned: -savedIn }),
      row({ id: 'ah-retiro', spentOn: '2026-12-18', flowSigned: savedOut }),
    ]

    const balances = assignRunningBalances(rows)
    expect(balances.get('g-shared-maru')).toBeNull()

    const beforePartner = balances.get('g-shared-me')
    const afterPartner = balances.get('t-sent')
    // El compartido de Maru no altera el corrido entre el previo y el siguiente con flujo.
    expect(beforePartner).toBe(normalizeMoney(base + extras - privateSpent - sharedPaidByMe))
    expect(afterPartner).toBe(normalizeMoney((beforePartner ?? 0) - sent))

    const pocket = monthPocket({
      base,
      privateSpent,
      sharedPaid: sharedPaidByMe,
      extras,
      savedIn,
      savedOut,
    })
    const effect = loanMonthEffect(coty, month, [
      { fromId: coty, toId: maru, amount: sent, period: month },
      { fromId: maru, toId: coty, amount: received, period: month },
    ])
    const card = homeAccountingCard(pocket, effect, 'Maru')
    expect(latestRunningBalance(balances, rows)).toBe(card.remaining)
  })

  it('compartido pagado por Maru: runningBalance null y no mueve el acumulado', () => {
    const rows = [
      row({ id: 'a', spentOn: '2026-12-01', flowSigned: 100 }),
      row({ id: 'b', spentOn: '2026-12-02', flowSigned: null }),
      row({ id: 'c', spentOn: '2026-12-03', flowSigned: -40 }),
    ]
    const balances = assignRunningBalances(rows)
    expect(balances.get('a')).toBe(100)
    expect(balances.get('b')).toBeNull()
    expect(balances.get('c')).toBe(60)
  })

  it('saldo negativo cuando los gastos superan el ingreso', () => {
    const rows = [
      row({ id: 'sueldo', spentOn: '2026-12-01', flowSigned: 10_000, isSalary: true }),
      row({ id: 'gasto', spentOn: '2026-12-10', flowSigned: -25_000 }),
    ]
    const balances = assignRunningBalances(rows)
    expect(balances.get('gasto')).toBe(-15_000)
    expect(latestRunningBalance(balances, rows)).toBe(-15_000)
  })

  it('con subconjunto filtrado, los saldos precalculados sobre el mes completo se mantienen', () => {
    const full = [
      row({ id: 'sueldo', spentOn: '2026-12-01', flowSigned: 100_000, isSalary: true }),
      row({ id: 'extra', spentOn: '2026-12-02', flowSigned: 20_000 }),
      row({ id: 'gasto', spentOn: '2026-12-05', flowSigned: -30_000 }),
      row({ id: 'otro', spentOn: '2026-12-08', flowSigned: -10_000 }),
    ]
    const balances = assignRunningBalances(full)
    const filtered = full.filter((item) => item.id === 'extra' || item.id === 'gasto')
    expect(filtered.map((item) => balances.get(item.id))).toEqual([120_000, 90_000])
    // Sin recalcular solo sobre el filtro (eso daría 20k y −10k).
    expect(balances.get('gasto')).not.toBe(-30_000)
  })

  it('sueldo base del día 1 va antes que otros del mismo día', () => {
    const a = row({ id: 'extra-zzz', spentOn: '2026-12-01', flowSigned: 1 })
    const b = row({ id: 'sueldo-2026-12-01', spentOn: '2026-12-01', flowSigned: 2, isSalary: true })
    expect(compareMovementsChronological(b, a)).toBeLessThan(0)
  })
})
