import { type HouseholdDebt } from './debt.ts'
import { formatMoney, normalizeMoney } from './format.ts'
import { helpPartnerName } from './finance-nav.ts'

export type DebtBreakdownLine = {
  kind: 'title' | 'section' | 'item' | 'subtotal' | 'equation' | 'conclusion' | 'note'
  text: string
  bold?: boolean
}

export type DebtBreakdownRow = {
  label: string
  /** Signo tipográfico de la columna. */
  sign: '+' | '−'
  /** Magnitud (siempre ≥ 0) para formatear el monto. */
  amount: number
}

export type DebtBreakdownBlock = {
  title: string
  note: string | null
  rows: DebtBreakdownRow[]
  subtotalLabel: string
  subtotal: number
}

export type DebtBreakdownView = {
  title: string
  transfers: DebtBreakdownBlock
  shared: DebtBreakdownBlock
  /** Suma «$ A + $ B» o «$ A − $ |B|». */
  sumText: string
  /** Monto del = (mismo |D| que la tarjeta). */
  total: number
  /** Frase final con punto. */
  phrase: string
  signed: number
  amount: number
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

/** Frase del modal: «X te debe $ Y.» / «Le debés $ Y a X.» / «Están a mano.» */
export function debtSheetPhrase(meId: string, partnerName: string, debt: HouseholdDebt): string {
  const name = helpPartnerName(partnerName)
  if (debt.even || debt.amount === 0) return 'Están a mano.'
  const money = formatMoney(debt.amount)
  if (debt.creditorId === meId) return `${name} te debe ${money}.`
  return `Le debés ${money} a ${name}.`
}

/** Suma de los dos subtotales: si el segundo es negativo, «$ A − $ |B|». */
export function formatDebtSubtotalSum(transfersPart: number, sharedPart: number): string {
  const a = normalizeMoney(transfersPart)
  const b = normalizeMoney(sharedPart)
  if (b < 0) return `${formatMoney(a)} − ${formatMoney(Math.abs(b))}`
  return `${formatMoney(a)} + ${formatMoney(b)}`
}

/** Desglose estructurado para el modal (valores reales). */
export function debtBreakdownView(input: {
  meId: string
  monthLabel: string
  partnerName: string
  debt: HouseholdDebt
}): DebtBreakdownView {
  const mes = input.monthLabel.trim().toLowerCase() || 'este mes'
  const otro = helpPartnerName(input.partnerName)
  const debt = input.debt
  const neto = debt.transfersPart
  const dif = debt.sharedPart

  const transfers: DebtBreakdownBlock = {
    title: '1. Transferencias pendientes',
    note: 'sin contar devoluciones ni meses ya saldados',
    rows: [
      { label: 'Le pasaste', sign: '+', amount: normalizeMoney(Math.abs(debt.sent)) },
      { label: 'Te pasó', sign: '−', amount: normalizeMoney(Math.abs(debt.received)) },
    ],
    subtotalLabel: 'Subtotal transferencias',
    subtotal: neto,
  }

  const shared: DebtBreakdownBlock = debt.monthSettled
    ? {
        title: `2. Gastos compartidos de ${mes}`,
        note: 'mes saldado',
        rows: [
          { label: `Le tocaba a ${otro} (0%)`, sign: '+', amount: 0 },
          { label: `Pagó ${otro}`, sign: '−', amount: 0 },
        ],
        subtotalLabel: 'Subtotal compartidos',
        subtotal: 0,
      }
    : {
        title: `2. Gastos compartidos de ${mes}`,
        note: `(total: ${formatMoney(debt.sharedTotal)})`,
        rows: [
          {
            label: `Le tocaba a ${otro} (${Math.round(debt.partnerPercent)}%)`,
            sign: '+',
            amount: normalizeMoney(Math.abs(debt.partnerShare)),
          },
          {
            label: `Pagó ${otro}`,
            sign: '−',
            amount: normalizeMoney(Math.abs(debt.partnerPaid)),
          },
        ],
        subtotalLabel: 'Subtotal compartidos',
        subtotal: dif,
      }

  return {
    title: `Cómo calculamos el saldo de ${mes} con ${otro}`,
    transfers,
    shared,
    sumText: formatDebtSubtotalSum(neto, dif),
    total: debt.amount,
    phrase: debtSheetPhrase(input.meId, otro, debt),
    signed: debt.signed,
    amount: debt.amount,
  }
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
