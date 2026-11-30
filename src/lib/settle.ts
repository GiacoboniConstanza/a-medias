import { householdDebt, type DebtTransfer } from './debt.ts'
import { formatMoney, normalizeMoney } from './format.ts'
import type { SplitResult } from './split.ts'

export type MonthSettlementPlan = {
  month: string
  /** Neto de compartidos (|partner.balance| del mes); 0 si mes saldado. */
  expenseAmount: number
  expenseDebtorId: string | null
  debtorId: string | null
  creditorId: string | null
  /** |D| saldo total (transferencias + compartidos). */
  amount: number
  transfersPart: number
  sharedPart: number
  canSettle: boolean
  blockedReason: string | null
}

function periodKey(value: string): string {
  return value.slice(0, 10)
}

/**
 * Arma el saldo del mes: transferencias abiertas + neto de compartidos.
 * canSettle si D>0, o D=0 con compartidos del mes aún sin saldar.
 */
export function planMonthSettlement(input: {
  month: string
  meId: string
  partnerId: string | null
  split: SplitResult
  transfers: readonly DebtTransfer[]
  alreadySettled: boolean
}): MonthSettlementPlan {
  const debt = householdDebt({
    meId: input.meId,
    partnerId: input.partnerId,
    month: input.month,
    transfers: input.transfers,
    split: input.split,
    monthSettled: input.alreadySettled,
  })
  const expenseAmount = normalizeMoney(Math.abs(debt.sharedPart))
  const expenseDebtorId =
    expenseAmount > 0
      ? debt.sharedPart > 0
        ? input.partnerId
        : debt.sharedPart < 0
          ? input.meId
          : null
      : null
  // sharedPart > 0 → partner me debe por compartidos → partner is expense debtor
  // Actually sharedPart = -partner.balance. If partner.balance < 0, partner paid less → partner owes → expenseDebtorId = partner
  // partner.balance < 0 ⇒ sharedPart > 0 ⇒ expenseDebtorId = partnerId ✓
  // partner.balance > 0 ⇒ sharedPart < 0 ⇒ I owe on shared ⇒ expenseDebtorId = meId ✓

  const canCloseEven =
    debt.amount === 0 && input.split.total > 0 && input.partnerId != null
  const canSettle =
    !input.alreadySettled &&
    input.partnerId != null &&
    ((debt.amount > 0 && debt.debtorId != null && debt.creditorId != null) || canCloseEven)

  // D=0: igual hace falta deudora/acreedora en settlements (monto 0, sin transferencia).
  const debtorId = debt.debtorId ?? (canCloseEven ? input.partnerId : null)
  const creditorId = debt.creditorId ?? (canCloseEven ? input.meId : null)

  return {
    month: periodKey(input.month),
    expenseAmount,
    expenseDebtorId: expenseAmount > 0 ? expenseDebtorId : null,
    debtorId,
    creditorId,
    amount: debt.amount,
    transfersPart: debt.transfersPart,
    sharedPart: debt.sharedPart,
    canSettle,
    blockedReason: input.alreadySettled || canSettle ? null : 'No hay nada para saldar este mes.',
  }
}

export function passPhrase(partnerName: string, meIsCreditor: boolean, amount: number): string {
  const money = formatMoney(amount)
  if (meIsCreditor) return `${partnerName} te pasa ${money}`
  return `Le pasás ${money} a ${partnerName}`
}

/** Texto de «Te quedan» en la ConfirmSheet de saldar. */
export function settleTransferConfirmCopy(registerTransfer: boolean, meIsCreditor: boolean): string {
  if (!registerTransfer) return 'Eso no cambia lo que te queda.'
  if (meIsCreditor) return 'Se registra la transferencia y se suma a lo que te queda.'
  return 'Se registra la transferencia y se descuenta de lo que te queda.'
}

export type SettlePaidCheck = {
  ok: boolean
  paid: number
  forgiven: number
  error: string | null
}

/**
 * Monto a pagar al saldar.
 * Si total es 0 (cerrar mes a mano), solo acepta paid = 0.
 * Si total > 0: 0 < paid ≤ total.
 */
export function checkSettlePaidAmount(paidRaw: number, total: number): SettlePaidCheck {
  const paid = normalizeMoney(paidRaw)
  const max = normalizeMoney(total)
  if (max === 0) {
    if (paid !== 0) {
      return { ok: false, paid, forgiven: 0, error: 'Este mes está a mano: el monto tiene que ser 0.' }
    }
    return { ok: true, paid: 0, forgiven: 0, error: null }
  }
  if (!(paid > 0) || paid > max) {
    return {
      ok: false,
      paid,
      forgiven: 0,
      error: 'El monto tiene que ser mayor a 0 y como máximo el saldo.',
    }
  }
  return {
    ok: true,
    paid,
    forgiven: normalizeMoney(max - paid),
    error: null,
  }
}

export function settleForgivenCopy(forgiven: number): string | null {
  const amount = normalizeMoney(forgiven)
  if (amount <= 0) return null
  return `Se cierra con ${formatMoney(amount)} de diferencia`
}

/** Aviso en la hoja cuando el mes ya está saldado. */
export function settledMonthBanner(amount: number, expectedAmount: number | null | undefined): string {
  const paid = normalizeMoney(amount)
  const expected = expectedAmount == null ? null : normalizeMoney(expectedAmount)
  if (expected != null && paid < expected) {
    return `Mes saldado por ${formatMoney(paid)}, con ${formatMoney(expected - paid)} de diferencia.`
  }
  return 'Mes saldado.'
}
