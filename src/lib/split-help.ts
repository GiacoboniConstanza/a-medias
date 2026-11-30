import { formatMoney } from './format.ts'
import { helpPartnerName } from './finance-nav.ts'

export type SplitHelpCard = {
  title: string
  body: string
  example?: string
}

/** Texto corto de la ayuda del reparto; {nombre} = display_name de la compañera. */
export function splitHelpCards(partnerDisplayName: string | null | undefined): SplitHelpCard[] {
  const nombre = helpPartnerName(partnerDisplayName)
  const sixty = formatMoney(60_000)
  const forty = formatMoney(40_000)
  return [
    {
      title: 'El reparto',
      body: 'Los gastos compartidos del mes se parten por porcentaje: según los sueldos, mitad y mitad, o a mano. Si eligieron según los sueldos y falta uno, va mitad y mitad hasta que lo carguen. Lo personal no se parte.',
    },
    {
      title: 'El saldo entre ustedes',
      body: 'Suma las transferencias sin saldar y lo que cada una puso de más o de menos en los compartidos del mes.',
      example: `le pasaste ${sixty} a ${nombre}. Ella paga un compartido de ${forty}, mitad y mitad. ${nombre} te debe ${forty}.`,
    },
    {
      title: 'Devolver y saldar',
      body: 'Para devolver, cargá una transferencia al revés. «Saldar mes» cierra las transferencias abiertas y el mes queda a mano. Las transferencias también mueven tu «Te quedan»: lo que pasás se resta y lo que recibís se suma.',
    },
  ]
}
