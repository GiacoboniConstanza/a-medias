import { normalizeMoney } from './format.ts'

export type RunningBalanceInput = {
  id: string
  spentOn: string
  flowSigned: number | null
  /** El sueldo base del día 1 va primero entre empates de fecha. */
  isSalary?: boolean
}

/**
 * Orden cronológico (más antiguo → más reciente): inverso al de la lista visual
 * (`spentOn` desc + `id` desc). El sueldo base del día 1 queda primero ese día.
 */
export function compareMovementsChronological(a: RunningBalanceInput, b: RunningBalanceInput): number {
  const byDate = a.spentOn.localeCompare(b.spentOn)
  if (byDate !== 0) return byDate
  if (a.isSalary && !b.isSalary) return -1
  if (!a.isSalary && b.isSalary) return 1
  return a.id.localeCompare(b.id)
}

/**
 * Saldo de caja del mes por movimiento.
 * Se calcula SIEMPRE sobre el mes completo (sin filtros de pantalla).
 * `flowSigned == null` → `runningBalance` null (no mueve la caja).
 */
export function assignRunningBalances(rows: readonly RunningBalanceInput[]): Map<string, number | null> {
  const ordered = [...rows].sort(compareMovementsChronological)
  const result = new Map<string, number | null>()
  let running = 0
  for (const row of ordered) {
    if (row.flowSigned == null) {
      result.set(row.id, null)
      continue
    }
    running = normalizeMoney(running + row.flowSigned)
    result.set(row.id, running)
  }
  return result
}

/** Último saldo corrido del mes (movimiento más reciente con flujo). */
export function latestRunningBalance(balances: ReadonlyMap<string, number | null>, rows: readonly RunningBalanceInput[]): number | null {
  const ordered = [...rows].sort(compareMovementsChronological)
  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    const row = ordered[index]
    if (!row) continue
    const value = balances.get(row.id)
    if (value != null) return value
  }
  return null
}
