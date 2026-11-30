import {
  debtPhrase,
  formatDebtLineAmount,
  formatDebtSumOperand,
  type HouseholdDebt,
} from './debt.ts'
import { formatMoney, normalizeMoney } from './format.ts'
import { helpPartnerName } from './finance-nav.ts'

export type DebtBreakdownLine = {
  kind: 'title' | 'section' | 'item' | 'subtotal' | 'equation' | 'conclusion' | 'note'
  text: string
  /** Solo la ecuación final va en negrita en el sheet. */
  bold?: boolean
}

/** Plantilla genérica de la ayuda (variables literales entre llaves). */
export function debtHelpTemplateLines(): DebtBreakdownLine[] {
  return [
    { kind: 'title', text: 'Cómo calculamos el saldo de {mes} con {otro_usuario}' },
    {
      kind: 'section',
      text: '1. Transferencias pendientes (sin contar devoluciones ni meses ya saldados)',
    },
    { kind: 'item', text: '- Lo que le pasaste sin devolver: + {transf_enviadas}' },
    { kind: 'item', text: '- Lo que te pasó sin devolver: − {transf_recibidas}' },
    { kind: 'subtotal', text: '- Subtotal transferencias: {neto_transferencias}' },
    { kind: 'section', text: '2. Gastos compartidos de {mes} (total: {total_compartidos})' },
    {
      kind: 'item',
      text: '- Lo que le tocaba poner a {otro_usuario} ({porcentaje_otro}%): + {le_tocaba}',
    },
    { kind: 'item', text: '- Lo que efectivamente pagó {otro_usuario}: − {pago_otro}' },
    { kind: 'subtotal', text: '- Subtotal compartidos: {dif_compartidos}' },
    { kind: 'section', text: '3. Saldo final' },
    {
      kind: 'equation',
      text: '{neto_transferencias} + {dif_compartidos} = {saldo_final}',
      bold: true,
    },
    { kind: 'conclusion', text: '- Si da mayor a 0: {otro_usuario} te debe {saldo_final}.' },
    {
      kind: 'conclusion',
      text: '- Si da menor a 0: Le debés {saldo_final_absoluto} a {otro_usuario}.',
    },
    { kind: 'conclusion', text: '- Si da 0: Están a mano.' },
  ]
}

/** Desglose con valores reales; solo una línea final según el signo. */
export function debtBreakdownLines(input: {
  meId: string
  monthLabel: string
  partnerName: string
  debt: HouseholdDebt
}): DebtBreakdownLine[] {
  const mes = input.monthLabel.trim().toLowerCase() || 'este mes'
  const otro = helpPartnerName(input.partnerName)
  const debt = input.debt
  const neto = debt.transfersPart
  const dif = debt.sharedPart
  const signed = debt.signed
  const lines: DebtBreakdownLine[] = [
    { kind: 'title', text: `Cómo calculamos el saldo de ${mes} con ${otro}` },
    {
      kind: 'section',
      text: '1. Transferencias pendientes (sin contar devoluciones ni meses ya saldados)',
    },
    {
      kind: 'item',
      text: `- Lo que le pasaste sin devolver: + ${formatDebtLineAmount(debt.sent)}`,
    },
    {
      kind: 'item',
      text: `- Lo que te pasó sin devolver: − ${formatDebtLineAmount(debt.received)}`,
    },
    {
      kind: 'subtotal',
      text: `- Subtotal transferencias: ${formatMoney(neto)}`,
    },
  ]

  if (debt.monthSettled) {
    lines.push({
      kind: 'section',
      text: `2. Gastos compartidos de ${mes} (mes saldado)`,
    })
    lines.push({
      kind: 'note',
      text: 'Este mes ya está saldado: el bloque de compartidos vale 0.',
    })
    lines.push({ kind: 'subtotal', text: `- Subtotal compartidos: ${formatMoney(0)}` })
  } else {
    lines.push({
      kind: 'section',
      text: `2. Gastos compartidos de ${mes} (total: ${formatMoney(debt.sharedTotal)})`,
    })
    lines.push({
      kind: 'item',
      text: `- Lo que le tocaba poner a ${otro} (${Math.round(debt.partnerPercent)}%): + ${formatDebtLineAmount(debt.partnerShare)}`,
    })
    lines.push({
      kind: 'item',
      text: `- Lo que efectivamente pagó ${otro}: − ${formatDebtLineAmount(debt.partnerPaid)}`,
    })
    lines.push({
      kind: 'subtotal',
      text: `- Subtotal compartidos: ${formatMoney(dif)}`,
    })
  }

  lines.push({ kind: 'section', text: '3. Saldo final' })
  lines.push({
    kind: 'equation',
    text: `${formatDebtSumOperand(neto)} + ${formatDebtSumOperand(dif)} = ${formatMoney(signed)}`,
    bold: true,
  })

  lines.push({ kind: 'conclusion', text: debtPhrase(input.meId, otro, debt) })

  return lines
}

/** El saldo del desglose coincide con householdDebt.signed / amount. */
export function breakdownMatchesDebt(debt: HouseholdDebt): boolean {
  const recomputed = normalizeMoney(debt.transfersPart + debt.sharedPart)
  if (recomputed !== debt.signed) return false
  if (normalizeMoney(Math.abs(debt.signed)) !== debt.amount) return false
  if (normalizeMoney(debt.sent - debt.received) !== debt.transfersPart) return false
  if (debt.monthSettled) return debt.sharedPart === 0
  return normalizeMoney(debt.partnerShare - debt.partnerPaid) === debt.sharedPart
}
