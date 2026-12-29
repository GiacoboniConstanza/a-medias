/** Destinos y filas de navegación de Finanzas (topbar, ajustes, ayuda). */

export const FINANCE_SETTINGS_ROWS = [
  { to: '/reparto', label: 'Reparto', icon: 'scale-balanced' as const },
  { to: '/sueldo', label: 'Sueldos', icon: 'building' as const },
  {
    id: 'meta-ahorro',
    label: 'Meta de ahorro',
    icon: 'bullseye' as const,
    action: 'saving-goal' as const,
  },
  { to: '/ajustes/categorias', label: 'Categorías', icon: 'tag' as const },
  { to: '/reparto/ayuda', label: 'Cómo funciona', icon: 'circle-info' as const },
] as const

/** Lead del topbar de Finanzas: casita+Finanzas en hub, saludo si no. */
export function financeTopBarLead(hub: boolean): 'crumb' | 'greeting' {
  return hub ? 'crumb' : 'greeting'
}

/** Flechita a /modulos solo cuando no hay hub. */
export function financeTopBarShowsModules(hub: boolean): boolean {
  return !hub
}

/** Engranaje marcado en la ruta de Ajustes. */
export function financeGearAriaCurrent(pathname: string): 'page' | undefined {
  return pathname === '/ajustes' ? 'page' : undefined
}

/** Volver al Resumen desde pantallas de segundo nivel. */
export function financeHomeBackTo(hub: boolean): '/' | '/finanzas' {
  return hub ? '/finanzas' : '/'
}

/** Detalle de ahorro vuelve a la lista. */
export function savingDetailBackTo(): '/ahorros' {
  return '/ahorros'
}

/** Comparar meses vuelve a Mi año. */
export function compareMonthsBackTo(): '/informes?vista=anual' {
  return '/informes?vista=anual'
}

/**
 * Contrato UI Gastos fijos: el mes no es h1 (queda el de FinanceSecondTitle).
 * MonthSwitcher usa <p> cuando heading es false.
 */
export const REMINDERS_MONTH_AS_HEADING = false

/** Reparto y Sueldo vuelven a Ajustes. */
export function financeSettingsBackTo(): '/ajustes' {
  return '/ajustes'
}

/** Mi año vuelve a Finanzas. */
export function yearBackTo(): '/finanzas' {
  return '/finanzas'
}

/** Volver de la ayuda: origen en state o Reparto. */
export function helpBackTo(from: unknown): string {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) return from
  return '/reparto'
}

/** Nombre de la compañera para la ayuda (nunca hardcodeado). */
export function helpPartnerName(displayName: string | null | undefined): string {
  const trimmed = displayName?.trim()
  return trimmed || 'tu compañera'
}
