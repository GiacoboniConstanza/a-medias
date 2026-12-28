/**
 * Signo para mostrar un gasto vs. si cuenta en «Salió».
 * Los compartidos que pagó la otra no llevan − (no salieron de mi billetera).
 */
export function expenseDisplaySigned(amount: number, paidByMe = true): number | null {
  if (!paidByMe) return null
  return -Math.abs(amount)
}

/** ¿Este gasto sale de mi plata este mes? (pagado por mí). */
export function expenseCountsAsOutflow(paidByMe: boolean): boolean {
  return paidByMe
}

export function expenseFlowSigned(amount: number, paidByMe: boolean): number | null {
  return paidByMe ? expenseDisplaySigned(amount, true) : null
}
