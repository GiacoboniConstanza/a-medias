import { debtHelpTemplateLines } from './debt-breakdown.ts'
import { helpPartnerName } from './finance-nav.ts'

export type SplitHelpCard = {
  title: string
  body?: string
  /** Líneas del desglose (tarjeta del saldo). */
  breakdown?: ReturnType<typeof debtHelpTemplateLines>
  example?: string
}

/** Texto corto de la ayuda del reparto. */
export function splitHelpCards(partnerDisplayName: string | null | undefined): SplitHelpCard[] {
  // partnerDisplayName queda para tarjetas futuras; la plantilla del saldo usa {otro_usuario}.
  void helpPartnerName(partnerDisplayName)
  return [
    {
      title: 'El reparto',
      body: 'Los gastos compartidos del mes se parten por porcentaje: según los sueldos, mitad y mitad, o a mano. Si eligieron según los sueldos y falta uno, va mitad y mitad hasta que lo carguen. Lo personal no se parte.',
    },
    {
      title: 'El saldo entre ustedes',
      breakdown: debtHelpTemplateLines(),
    },
    {
      title: 'Devolver y saldar',
      body: 'Para devolver, cargá una transferencia al revés. «Saldar mes» cierra las transferencias abiertas y el mes queda a mano. Las transferencias también mueven tu «Te quedan»: lo que pasás se resta y lo que recibís se suma.',
    },
  ]
}
