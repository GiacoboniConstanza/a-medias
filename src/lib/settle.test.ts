import { describe, expect, it } from 'vitest'
import { monthPocket } from './derive.ts'
import { formatMoney } from './format.ts'
import { loanMonthEffect, remainingAfterLoans } from './transfers.ts'
import {
  checkSettlePaidAmount,
  passPhrase,
  planMonthSettlement,
  settleForgivenCopy,
  settleTransferConfirmCopy,
  settledMonthBanner,
} from './settle.ts'
import { splitByPercents, type SplitResult } from './split.ts'
import type { DebtTransfer } from './debt.ts'

const coty = 'coty'
const maru = 'maru'

const maruDebe = splitByPercents(
  779_553,
  [
    { id: maru, name: 'Maru', percent: 40, paid: 154_900 },
    { id: coty, name: 'Coty', percent: 60, paid: 624_653 },
  ],
  false,
)

const aMano = splitByPercents(
  10_000,
  [
    { id: coty, name: 'Coty', percent: 60, paid: 6_000 },
    { id: maru, name: 'Maru', percent: 40, paid: 4_000 },
  ],
  false,
)

const pocket = monthPocket({ base: 900_000, privateSpent: 72_000, sharedPaid: 30_000, extras: 300_000 })

function t(
  partial: Partial<DebtTransfer> & Pick<DebtTransfer, 'fromId' | 'toId' | 'amount' | 'period'>,
): DebtTransfer {
  return { settlementId: null, closedAt: null, ...partial }
}

describe('saldar el mes', () => {
  it('saldar arma D con compartidos (sin transferencias)', () => {
    const plan = planMonthSettlement({
      month: '2026-11-01',
      meId: coty,
      partnerId: maru,
      split: maruDebe,
      transfers: [],
      alreadySettled: false,
    })
    expect(plan.expenseAmount).toBe(156_921.2)
    expect(plan.debtorId).toBe(maru)
    expect(plan.creditorId).toBe(coty)
    expect(plan.amount).toBe(156_921.2)
    expect(plan.canSettle).toBe(true)
    expect(plan.expenseDebtorId).toBe(maru)
  })

  it('a mano con compartidos equilibrados se puede cerrar el mes', () => {
    const plan = planMonthSettlement({
      month: '2026-11-01',
      meId: coty,
      partnerId: maru,
      split: aMano,
      transfers: [],
      alreadySettled: false,
    })
    expect(plan.amount).toBe(0)
    expect(plan.canSettle).toBe(true)
    expect(plan.debtorId).toBe(maru)
    expect(plan.creditorId).toBe(coty)
  })

  it('sin nada (sin compartidos ni transferencias) no se puede saldar', () => {
    const empty = splitByPercents(0, [
      { id: coty, name: 'Coty', percent: 50, paid: 0 },
      { id: maru, name: 'Maru', percent: 50, paid: 0 },
    ], false)
    const plan = planMonthSettlement({
      month: '2026-11-01',
      meId: coty,
      partnerId: maru,
      split: empty,
      transfers: [],
      alreadySettled: false,
    })
    expect(plan.canSettle).toBe(false)
    expect(plan.blockedReason).toBe('No hay nada para saldar este mes.')
  })

  it('no se puede saldar dos veces', () => {
    const plan = planMonthSettlement({
      month: '2026-11-01',
      meId: coty,
      partnerId: maru,
      split: maruDebe,
      transfers: [],
      alreadySettled: true,
    })
    expect(plan.canSettle).toBe(false)
    // Mes saldado: sharedPart = 0; sin transferencias abiertas → D = 0.
    expect(plan.sharedPart).toBe(0)
    expect(plan.amount).toBe(0)
  })

  it('suma transferencias abiertas al saldo', () => {
    const plan = planMonthSettlement({
      month: '2026-12-01',
      meId: coty,
      partnerId: maru,
      split: splitByPercents(
        40_000,
        [
          { id: coty, name: 'Coty', percent: 50, paid: 0 },
          { id: maru, name: 'Maru', percent: 50, paid: 40_000 },
        ],
        false,
      ),
      transfers: [t({ fromId: coty, toId: maru, amount: 60_000, period: '2026-12-01' })],
      alreadySettled: false,
    })
    expect(plan.transfersPart).toBe(60_000)
    expect(plan.sharedPart).toBe(-20_000)
    expect(plan.amount).toBe(40_000)
    expect(plan.debtorId).toBe(maru)
  })

  it('cierra centavos impares del reparto', () => {
    const odd: SplitResult = {
      total: 0.03,
      rows: [
        { id: coty, name: 'Coty', percent: 50, share: 0.015, paid: 0, balance: -0.02 },
        { id: maru, name: 'Maru', percent: 50, share: 0.015, paid: 0.03, balance: 0.02 },
      ],
      debtorId: coty,
      creditorId: maru,
      amount: 0.02,
      usedEvenSplit: false,
    }
    const plan = planMonthSettlement({
      month: '2026-11-01',
      meId: coty,
      partnerId: maru,
      split: odd,
      transfers: [],
      alreadySettled: false,
    })
    expect(plan.amount).toBe(0.02)
    expect(plan.creditorId).toBe(maru)
    expect(plan.debtorId).toBe(coty)
    expect(passPhrase('Maru', false, plan.amount)).toBe('Le pasás $ 0,02 a Maru')
    expect(passPhrase('Coty', true, plan.amount)).toBe('Coty te pasa $ 0,02')
  })

  it('el reparto no mueve Te quedan; las transferencias sí', () => {
    const cash = monthPocket({ base: 1_000, privateSpent: 0, sharedPaid: 100, extras: 0 })
    expect(cash.spent).toBe(100)
    expect(cash.remaining).toBe(900)
    const plan = planMonthSettlement({
      month: '2026-11-01',
      meId: coty,
      partnerId: maru,
      split: maruDebe,
      transfers: [],
      alreadySettled: false,
    })
    expect(plan.expenseAmount).toBe(156_921.2)
    expect(plan.amount).toBe(156_921.2)
    const before = loanMonthEffect(coty, '2026-11-01', [])
    expect(remainingAfterLoans(cash.income, cash.spent, before.net)).toBe(900)
    const after = loanMonthEffect(coty, '2026-11-01', [
      { fromId: coty, toId: maru, amount: 300, period: '2026-11-01' },
    ])
    expect(after.given).toBe(300)
    expect(remainingAfterLoans(cash.income, cash.spent, after.net)).toBe(600)
    expect(remainingAfterLoans(cash.income, cash.spent, after.net)).not.toBe(900 - plan.expenseAmount)
    expect(remainingAfterLoans(pocket.income, pocket.spent, before.net)).toBe(1_098_000)
  })

  it('texto de ConfirmSheet según switch y acreedora', () => {
    expect(settleTransferConfirmCopy(false, false)).toBe('Eso no cambia lo que te queda.')
    expect(settleTransferConfirmCopy(false, true)).toBe('Eso no cambia lo que te queda.')
    expect(settleTransferConfirmCopy(true, false)).toBe(
      'Se registra la transferencia y se descuenta de lo que te queda.',
    )
    expect(settleTransferConfirmCopy(true, true)).toBe(
      'Se registra la transferencia y se suma a lo que te queda.',
    )
  })

  it('valida monto pagado y texto de diferencia', () => {
    expect(checkSettlePaidAmount(0, 4000).ok).toBe(false)
    expect(checkSettlePaidAmount(-1, 4000).ok).toBe(false)
    expect(checkSettlePaidAmount(4000.01, 4000).ok).toBe(false)
    expect(checkSettlePaidAmount(4000, 4000)).toMatchObject({ ok: true, paid: 4000, forgiven: 0 })
    expect(checkSettlePaidAmount(2500, 4000)).toMatchObject({ ok: true, paid: 2500, forgiven: 1500 })
    expect(checkSettlePaidAmount(0, 0)).toMatchObject({ ok: true, paid: 0, forgiven: 0 })
    expect(settleForgivenCopy(0)).toBeNull()
    expect(settleForgivenCopy(1500)).toBe(`Se cierra con ${formatMoney(1500)} de diferencia`)
    expect(settledMonthBanner(4000, 4000)).toBe('Mes saldado.')
    expect(settledMonthBanner(2500, 4000)).toBe(
      `Mes saldado por ${formatMoney(2500)}, con ${formatMoney(1500)} de diferencia.`,
    )
    expect(settledMonthBanner(2500, null)).toBe('Mes saldado.')
  })
})
