import { formatMoney, normalizeMoney, toCents } from './format.ts'
import type { SplitResult } from './split.ts'

/** Transferencia mínima para el saldo (abierta = closedAt y settlementId null). */
export type DebtTransfer = {
  fromId: string
  toId: string
  amount: number
  period: string
  settlementId: string | null
  closedAt: string | null
}

export type HouseholdDebt = {
  debtorId: string | null
  creditorId: string | null
  /** |D| */
  amount: number
  /** Σ(me→partner) − Σ(partner→me) de abiertas con period ≤ mes. */
  transfersPart: number
  /** Mes saldado → 0; si no, −partner.balance (pagó − parte). */
  sharedPart: number
  /** D_{partner→me}: >0 partner debe; <0 yo debo; 0 a mano. */
  signed: number
  even: boolean
}

function periodKey(value: string): string {
  return value.slice(0, 10)
}

/** Transferencia abierta para el saldo del mes m. */
export function isOpenDebtTransfer(transfer: DebtTransfer, month: string): boolean {
  if (transfer.closedAt != null) return false
  if (transfer.settlementId != null) return false
  return periodKey(transfer.period) <= periodKey(month)
}

/**
 * Saldo entre las dos del hogar.
 * D = transfersPart + sharedPart; >0 partner me debe; <0 yo le debo.
 */
export function householdDebt(input: {
  meId: string
  partnerId: string | null
  month: string
  transfers: readonly DebtTransfer[]
  split: SplitResult
  monthSettled: boolean
}): HouseholdDebt {
  const empty: HouseholdDebt = {
    debtorId: null,
    creditorId: null,
    amount: 0,
    transfersPart: 0,
    sharedPart: 0,
    signed: 0,
    even: true,
  }
  if (!input.partnerId) return empty

  let meToPartner = 0
  let partnerToMe = 0
  for (const transfer of input.transfers) {
    if (!isOpenDebtTransfer(transfer, input.month)) continue
    const between =
      (transfer.fromId === input.meId && transfer.toId === input.partnerId) ||
      (transfer.fromId === input.partnerId && transfer.toId === input.meId)
    if (!between) continue
    if (transfer.fromId === input.meId) meToPartner += toCents(transfer.amount)
    else partnerToMe += toCents(transfer.amount)
  }
  const transfersPart = normalizeMoney((meToPartner - partnerToMe) / 100)

  const partner = input.split.rows.find((row) => row.id === input.partnerId)
  const sharedPart = input.monthSettled
    ? 0
    : partner
      ? normalizeMoney(-partner.balance)
      : 0

  const signed = normalizeMoney(transfersPart + sharedPart)
  const amount = normalizeMoney(Math.abs(signed))
  const even = signed === 0
  let debtorId: string | null = null
  let creditorId: string | null = null
  if (!even) {
    if (signed > 0) {
      debtorId = input.partnerId
      creditorId = input.meId
    } else {
      debtorId = input.meId
      creditorId = input.partnerId
    }
  }
  return { debtorId, creditorId, amount, transfersPart, sharedPart, signed, even }
}

/** Textos: «Maru te debe $X» / «Le debés a Maru $X» / «Están a mano». */
export function debtPhrase(meId: string, partnerName: string, debt: HouseholdDebt): string {
  const name = partnerName.trim() || 'tu compañera'
  if (debt.even || debt.amount === 0) return 'Están a mano'
  const money = formatMoney(debt.amount)
  if (debt.creditorId === meId) return `${name} te debe ${money}`
  return `Le debés a ${name} ${money}`
}
