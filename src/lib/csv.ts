import type { Category, ExpenseItem, ExtraItem, SavingItem, SavingMove, SettlementItem } from './api.ts'
import { normalizeMoney } from './format.ts'
import { periodFromDate } from './period.ts'
import { effectiveSalary, type SalaryPoint } from './salary.ts'
import type { Transfer } from './transfers.ts'

export const MOVEMENTS_CSV_HEADER =
  'fecha,periodo,tipo_movimiento,subtipo,persona,pagador_o_origen,destino,categoria,titulo,monto,es_compartido,estado,notas'

export type CsvSettlement = SettlementItem & { month: string }

export type MovementsCsvInput = {
  meId: string
  names: Readonly<Record<string, string>>
  /** Meses para emitir fila de sueldo base (p. ej. el mes activo o todos los del historial). */
  salaryPeriods: readonly string[]
  salaryHistory: readonly SalaryPoint[]
  extras: readonly ExtraItem[]
  expenses: readonly ExpenseItem[]
  categories: readonly Category[]
  transfers: readonly Transfer[]
  savings: readonly SavingItem[]
  savingMoves: readonly SavingMove[]
  settlements: readonly CsvSettlement[]
  /** Porcentajes de reparto por período `YYYY-MM-01`. */
  splitByPeriod: Readonly<Record<string, Readonly<Record<string, number>>>>
}

type CsvRow = {
  fecha: string
  periodo: string
  tipo_movimiento: string
  subtipo: string
  persona: string
  pagador_o_origen: string
  destino: string
  categoria: string
  titulo: string
  monto: number
  es_compartido: 'Sí' | 'No'
  estado: string
  notas: string
}

/** Escape RFC 4180 para separador coma. */
export function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

export function csvMoney(value: number): string {
  return normalizeMoney(value).toFixed(2)
}

function personName(names: Readonly<Record<string, string>>, id: string): string {
  return names[id]?.trim() || id
}

/** Texto «Reparto 50% Coty / 50% Maru» con nombres ordenados. */
export function splitEstadoLabel(
  names: Readonly<Record<string, string>>,
  percents: Readonly<Record<string, number>> | undefined,
): string {
  const entries = Object.entries(percents ?? {})
    .map(([id, percent]) => ({ name: personName(names, id), percent }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  if (entries.length === 0) return 'Reparto sin datos'
  return `Reparto ${entries.map((row) => `${row.percent}% ${row.name}`).join(' / ')}`
}

function transferOpen(transfer: Pick<Transfer, 'closedAt' | 'settlementId'>): boolean {
  return transfer.closedAt == null && transfer.settlementId == null
}

function rowLine(row: CsvRow): string {
  return [
    csvCell(row.fecha),
    csvCell(row.periodo),
    csvCell(row.tipo_movimiento),
    csvCell(row.subtipo),
    csvCell(row.persona),
    csvCell(row.pagador_o_origen),
    csvCell(row.destino),
    csvCell(row.categoria),
    csvCell(row.titulo),
    csvMoney(row.monto),
    csvCell(row.es_compartido),
    csvCell(row.estado),
    csvCell(row.notas),
  ].join(',')
}

function compareRows(a: CsvRow, b: CsvRow): number {
  return (
    a.fecha.localeCompare(b.fecha) ||
    a.periodo.localeCompare(b.periodo) ||
    a.tipo_movimiento.localeCompare(b.tipo_movimiento, 'es') ||
    a.titulo.localeCompare(b.titulo, 'es')
  )
}

/** CSV completo de movimientos (UTF-8 BOM, 13 columnas) para asesor financiero. */
export function buildMovementsCsv(input: MovementsCsvInput): string {
  const meName = personName(input.names, input.meId)
  const categoryName = new Map(input.categories.map((row) => [row.id, row.name]))
  const savingName = new Map(input.savings.map((row) => [row.id, row.name]))
  const rows: CsvRow[] = []

  for (const period of input.salaryPeriods) {
    const amount = effectiveSalary([...input.salaryHistory], period)
    if (amount <= 0) continue
    rows.push({
      fecha: period.slice(0, 10),
      periodo: period.slice(0, 10),
      tipo_movimiento: 'Ingreso',
      subtipo: 'Sueldo base',
      persona: meName,
      pagador_o_origen: '',
      destino: '',
      categoria: '',
      titulo: 'Sueldo base',
      monto: amount,
      es_compartido: 'No',
      estado: 'Vigente en el período',
      notas: '',
    })
  }

  for (const extra of input.extras) {
    const periodo = periodFromDate(extra.receivedOn)
    rows.push({
      fecha: extra.receivedOn.slice(0, 10),
      periodo,
      tipo_movimiento: 'Ingreso',
      subtipo: 'Extra',
      persona: meName,
      pagador_o_origen: '',
      destino: '',
      categoria: '',
      titulo: extra.label?.trim() || 'Extra',
      monto: extra.amount,
      es_compartido: 'No',
      estado: 'Registrado',
      notas: extra.notes?.trim() || '',
    })
  }

  for (const expense of input.expenses) {
    if (expense.paidFromBag) continue
    if (!expense.isShared && expense.ownerId !== input.meId) continue
    const periodo = expense.period.slice(0, 10)
    const categoria = expense.categoryId ? (categoryName.get(expense.categoryId) ?? '') : ''
    if (expense.isShared) {
      rows.push({
        fecha: expense.spentOn.slice(0, 10),
        periodo,
        tipo_movimiento: 'Gasto compartido',
        subtipo: '',
        persona: meName,
        pagador_o_origen: personName(input.names, expense.payerId),
        destino: '',
        categoria,
        titulo: expense.title?.trim() || categoria || 'Gasto compartido',
        monto: expense.amount,
        es_compartido: 'Sí',
        estado: splitEstadoLabel(input.names, input.splitByPeriod[periodo]),
        notas: expense.notes?.trim() || '',
      })
    } else {
      rows.push({
        fecha: expense.spentOn.slice(0, 10),
        periodo,
        tipo_movimiento: 'Gasto personal',
        subtipo: '',
        persona: meName,
        pagador_o_origen: personName(input.names, expense.payerId),
        destino: '',
        categoria,
        titulo: expense.title?.trim() || categoria || 'Gasto',
        monto: expense.amount,
        es_compartido: 'No',
        estado: 'Registrado',
        notas: expense.notes?.trim() || '',
      })
    }
  }

  for (const transfer of input.transfers) {
    const periodo = transfer.period.slice(0, 10)
    const fromName = personName(input.names, transfer.fromId)
    const toName = personName(input.names, transfer.toId)
    rows.push({
      fecha: transfer.transferredOn.slice(0, 10),
      periodo,
      tipo_movimiento: 'Transferencia',
      subtipo: 'Transferencia entre hogar',
      persona: fromName,
      pagador_o_origen: fromName,
      destino: toName,
      categoria: '',
      titulo: 'Transferencia',
      monto: transfer.amount,
      es_compartido: 'No',
      estado: transferOpen(transfer) ? 'Abierta' : 'Saldada',
      notas: transfer.notes?.trim() || '',
    })
  }

  for (const move of input.savingMoves) {
    if (move.userId !== input.meId) continue
    const bag = savingName.get(move.savingId) ?? ''
    const titulo = move.title?.trim() || bag || (move.kind === 'aporte' ? 'Aporte' : 'Retiro')
    rows.push({
      fecha: move.spentOn.slice(0, 10),
      periodo: move.period.slice(0, 10),
      tipo_movimiento: 'Ahorro',
      subtipo: move.kind === 'aporte' ? 'Aporte' : 'Retiro',
      persona: meName,
      pagador_o_origen: '',
      destino: bag,
      categoria: '',
      titulo,
      monto: move.amount,
      es_compartido: 'No',
      estado: 'Registrado',
      notas: move.notes?.trim() || '',
    })
  }

  for (const settlement of input.settlements) {
    const periodo = settlement.month.slice(0, 10)
    const debtor = personName(input.names, settlement.debtorId)
    const creditor = personName(input.names, settlement.creditorId)
    rows.push({
      fecha: settlement.settledAt.slice(0, 10),
      periodo,
      tipo_movimiento: 'Liquidación',
      subtipo: 'Cierre de mes',
      persona: debtor,
      pagador_o_origen: debtor,
      destino: creditor,
      categoria: '',
      titulo: 'Cierre de mes',
      monto: settlement.amount,
      es_compartido: 'Sí',
      estado: 'Saldado',
      notas: '',
    })
  }

  rows.sort(compareRows)
  return `\uFEFF${[MOVEMENTS_CSV_HEADER, ...rows.map(rowLine)].join('\n')}`
}

export function downloadText(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
