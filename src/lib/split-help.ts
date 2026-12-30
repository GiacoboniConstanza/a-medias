import {
  debtBreakdownView,
  debtHelpTemplateLines,
  type DebtBreakdownLine,
  type DebtBreakdownView,
} from './debt-breakdown.ts'
import type { HouseholdDebt } from './debt.ts'
import { helpPartnerName } from './finance-nav.ts'
import { formatMoney } from './format.ts'

export type SplitHelpCard = {
  title: string
  body?: string
  /** Líneas del desglose (tarjeta del saldo). */
  breakdown?: DebtBreakdownLine[]
  example?: string
}

/** Líneas de ayuda del saldo con montos y nombres reales (misma cuenta que SaldoSheet). */
export function debtHelpFilledLines(view: DebtBreakdownView): DebtBreakdownLine[] {
  const transfersNet = formatMoney(view.transfers.subtotal)
  const sharedDiff = formatMoney(view.shared.subtotal)
  const total = formatMoney(view.total)
  return [
    { kind: 'title', text: view.title },
    {
      kind: 'section',
      text: `1. Transferencias pendientes${view.transfers.note ? ` (${view.transfers.note})` : ''}`,
    },
    ...view.transfers.rows.map(
      (row): DebtBreakdownLine => ({
        kind: 'item',
        text: `- ${row.label}: ${row.sign} ${formatMoney(row.amount)}`,
      }),
    ),
    { kind: 'subtotal', text: `- ${view.transfers.subtotalLabel}: ${transfersNet}` },
    {
      kind: 'section',
      text: `2. ${view.shared.title.replace(/^2\.\s*/, '')}${view.shared.note ? ` ${view.shared.note}` : ''}`,
    },
    ...view.shared.rows.map(
      (row): DebtBreakdownLine => ({
        kind: 'item',
        text: `- ${row.label}: ${row.sign} ${formatMoney(row.amount)}`,
      }),
    ),
    { kind: 'subtotal', text: `- ${view.shared.subtotalLabel}: ${sharedDiff}` },
    { kind: 'section', text: '3. Saldo final' },
    {
      kind: 'equation',
      text: `${view.sumText} = ${total}`,
      bold: true,
    },
    { kind: 'conclusion', text: view.phrase },
  ]
}

function genericSaldoBody(partnerLabel: string): string {
  return `El saldo del mes combina las transferencias pendientes entre vos y ${partnerLabel} con lo que cada una puso de más o de menos en los gastos compartidos. Si da a favor de una, la otra le debe esa diferencia. «Saldar mes» cierra el mes y quedan a mano.`
}

/** Texto corto de la ayuda del reparto. */
export function splitHelpCards(
  partnerDisplayName: string | null | undefined,
  debt?: { meId: string; monthLabel: string; debt: HouseholdDebt } | null,
): SplitHelpCard[] {
  const partner = helpPartnerName(partnerDisplayName)
  const saldoCard: SplitHelpCard = debt
    ? {
        title: 'El saldo entre ustedes',
        breakdown: debtHelpFilledLines(
          debtBreakdownView({
            meId: debt.meId,
            monthLabel: debt.monthLabel,
            partnerName: partner,
            debt: debt.debt,
          }),
        ),
      }
    : {
        title: 'El saldo entre ustedes',
        body: genericSaldoBody(partner),
      }

  return [
    {
      title: 'El reparto',
      body: 'Los gastos compartidos del mes se parten por porcentaje: según los sueldos, mitad y mitad, o a mano. Si eligieron según los sueldos y falta uno, va mitad y mitad hasta que lo carguen. Lo personal no se parte.',
    },
    saldoCard,
    {
      title: 'Devolver y saldar',
      body: 'Para devolver, cargá una transferencia al revés. «Saldar mes» cierra las transferencias abiertas y el mes queda a mano. Las transferencias también mueven tu «Te quedan»: lo que pasás se resta y lo que recibís se suma.',
    },
  ]
}

/** Solo para tests de la plantilla con llaves (no se muestra en pantalla). */
export { debtHelpTemplateLines }
