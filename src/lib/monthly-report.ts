import type { Category, ExpenseItem, FixedItem } from './api.ts'
import { formatMoney, normalizeMoney } from './format.ts'
import { mySharedCut } from './split.ts'
import type { LoanMonthEffect } from './transfers.ts'

export type MonthlyReportExpense = Pick<
  ExpenseItem,
  'id' | 'amount' | 'isShared' | 'ownerId' | 'payerId' | 'categoryId' | 'title'
>

export type MonthlyReportCategory = Pick<Category, 'id' | 'name' | 'icon'>

export type MonthlyBarTone = 'azul' | 'rosa' | 'ciruela' | 'salvia' | 'menta'

export type MonthlyBarSegment = {
  id: 'fijos' | 'variables' | 'reparto' | 'ahorro' | 'libre'
  label: string
  amount: number
  /** Fracción 0–1 del ancho visible (solo montos > 0, o libre si libre >= 0). */
  ratio: number
  tone: MonthlyBarTone
}

export type MonthlyBreakdownRow = {
  id: 'fijos' | 'variables' | 'reparto' | 'ahorro'
  label: string
  note: string | null
  amount: number
  /** null → mostrar «—». */
  pct: number | null
  tone: MonthlyBarTone
  /** D2: ocultar fila de reparto cuando es 0. */
  hidden: boolean
  /** Monto con signo − cuando debés del reparto. */
  signedDisplay: boolean
}

export type MonthlyLibreBlock =
  | {
      kind: 'libre'
      label: 'Libre'
      amount: number
      /** Texto bajo el título («X% de tus ingresos» / «Sin ingresos cargados»). */
      caption: string
    }
  | {
      kind: 'pasado'
      label: 'Te pasaste'
      amount: number
      caption: string
    }

export type MonthlyCategoryRow = {
  id: string
  name: string
  icon: string
  count: number
  realCost: number
  /** null → «—». */
  pct: number | null
  expenseIds: string[]
}

export type MonthlyReport = {
  ingresos: number
  fijos: number
  variables: number
  ahorro: number
  /** (sharedPaid − sharedMyShare) − transferNet. */
  repartoAdelantado: number
  sharedPaid: number
  sharedMyShare: number
  transferNet: number
  libre: number
  bar: MonthlyBarSegment[]
  rows: MonthlyBreakdownRow[]
  libreBlock: MonthlyLibreBlock
  categories: MonthlyCategoryRow[]
}

/** Costo real para el usuario: personal entero o parte del compartido. */
export function expenseRealCost(
  expense: Pick<ExpenseItem, 'amount' | 'isShared' | 'ownerId'>,
  meId: string,
  splitPercents: Readonly<Record<string, number>>,
): number {
  if (!expense.isShared) {
    return expense.ownerId === meId ? normalizeMoney(expense.amount) : 0
  }
  return normalizeMoney(mySharedCut(expense.amount, meId, splitPercents))
}

/** Ids de gastos del mes que vienen de un pago de gasto fijo. */
export function fixedExpenseIdSet(fixed: readonly Pick<FixedItem, 'payment'>[]): ReadonlySet<string> {
  const ids = new Set<string>()
  for (const item of fixed) {
    const expenseId = item.payment?.expenseId
    if (expenseId) ids.add(expenseId)
  }
  return ids
}

function pctOfIncome(part: number, ingresos: number): number | null {
  if (ingresos <= 0) return null
  return Math.round((Math.abs(part) / ingresos) * 100)
}

function libreCaption(libre: number, ingresos: number): string {
  if (ingresos <= 0) return 'Sin ingresos cargados'
  const pct = Math.round((Math.abs(libre) / ingresos) * 100)
  return libre >= 0 ? `${pct}% de tus ingresos` : `${pct}% sobre tus ingresos`
}

/** Arma el informe mensual reconciliado con «Te quedan». */
export function buildMonthlyReport(input: {
  meId: string
  base: number
  extras: number
  expenses: readonly MonthlyReportExpense[]
  fixed: readonly Pick<FixedItem, 'payment'>[]
  splitPercents: Readonly<Record<string, number>>
  savedIn: number
  savedOut: number
  transferEffect: Pick<LoanMonthEffect, 'net'>
  categories: readonly MonthlyReportCategory[]
}): MonthlyReport {
  const meId = input.meId
  const ingresos = normalizeMoney(input.base + input.extras)
  const fixedIds = fixedExpenseIdSet(input.fixed)
  const transferNet = normalizeMoney(input.transferEffect.net)
  const ahorro = normalizeMoney(input.savedIn - input.savedOut)

  let fijos = 0
  let variables = 0
  let sharedPaid = 0
  let sharedMyShare = 0

  const byCategory = new Map<
    string,
    { name: string; icon: string; count: number; realCost: number; expenseIds: string[] }
  >()
  const categoryMeta = new Map(input.categories.map((row) => [row.id, row]))

  for (const expense of input.expenses) {
    if (expense.isShared) {
      if (expense.payerId === meId) sharedPaid = normalizeMoney(sharedPaid + expense.amount)
      const cut = normalizeMoney(mySharedCut(expense.amount, meId, input.splitPercents))
      sharedMyShare = normalizeMoney(sharedMyShare + cut)
    }

    const real = expenseRealCost(expense, meId, input.splitPercents)
    if (real === 0 && !(expense.isShared && expense.payerId === meId)) {
      // Personal ajeno: no entra al informe del usuario.
      if (!expense.isShared) continue
    }

    if (real !== 0) {
      if (fixedIds.has(expense.id)) fijos = normalizeMoney(fijos + real)
      else variables = normalizeMoney(variables + real)

      const catId = expense.categoryId ?? '__none__'
      const meta = expense.categoryId ? categoryMeta.get(expense.categoryId) : null
      const current = byCategory.get(catId) ?? {
        name: meta?.name ?? 'Sin categoría',
        icon: meta?.icon ?? 'receipt',
        count: 0,
        realCost: 0,
        expenseIds: [],
      }
      current.count += 1
      current.realCost = normalizeMoney(current.realCost + real)
      current.expenseIds.push(expense.id)
      byCategory.set(catId, current)
    } else if (expense.isShared) {
      // Compartido con cut 0: no suma categoría.
    }
  }

  const repartoAdelantado = normalizeMoney(sharedPaid - sharedMyShare - transferNet)
  const libre = normalizeMoney(ingresos - (fijos + variables + ahorro + repartoAdelantado))

  const barParts: { id: MonthlyBarSegment['id']; label: string; amount: number; tone: MonthlyBarTone }[] = [
    { id: 'fijos', label: 'Gastos fijos', amount: fijos, tone: 'azul' },
    { id: 'variables', label: 'Gastos variables', amount: variables, tone: 'rosa' },
    { id: 'reparto', label: 'Te deben del reparto', amount: Math.max(0, repartoAdelantado), tone: 'ciruela' },
    { id: 'ahorro', label: 'Ahorro', amount: Math.max(0, ahorro), tone: 'salvia' },
  ]
  if (libre >= 0) {
    barParts.push({ id: 'libre', label: 'Libre', amount: libre, tone: 'menta' })
  }

  const positive = barParts.filter((part) => part.amount > 0)
  const positiveSum = positive.reduce((sum, part) => normalizeMoney(sum + part.amount), 0)
  const bar: MonthlyBarSegment[] = barParts.map((part) => ({
    ...part,
    ratio: part.amount > 0 && positiveSum > 0 ? part.amount / positiveSum : 0,
  }))

  const rows: MonthlyBreakdownRow[] = [
    {
      id: 'fijos',
      label: 'Gastos fijos',
      note: null,
      amount: fijos,
      pct: pctOfIncome(fijos, ingresos),
      tone: 'azul',
      hidden: false,
      signedDisplay: false,
    },
    {
      id: 'variables',
      label: 'Gastos variables',
      note: null,
      amount: variables,
      pct: pctOfIncome(variables, ingresos),
      tone: 'rosa',
      hidden: false,
      signedDisplay: false,
    },
    {
      id: 'reparto',
      label: repartoAdelantado < 0 ? 'Debés del reparto' : 'Te deben del reparto',
      note:
        repartoAdelantado < 0
          ? 'Todavía no salió de tu bolsillo'
          : 'Adelantado que todavía no volvió',
      amount: Math.abs(repartoAdelantado),
      pct: pctOfIncome(repartoAdelantado, ingresos),
      tone: 'ciruela',
      hidden: repartoAdelantado === 0,
      signedDisplay: repartoAdelantado < 0,
    },
    {
      id: 'ahorro',
      label: 'Ahorro',
      note: null,
      amount: Math.abs(ahorro),
      pct: pctOfIncome(ahorro, ingresos),
      tone: 'salvia',
      hidden: false,
      signedDisplay: ahorro < 0,
    },
  ]

  const libreBlock: MonthlyLibreBlock =
    libre >= 0
      ? { kind: 'libre', label: 'Libre', amount: libre, caption: libreCaption(libre, ingresos) }
      : { kind: 'pasado', label: 'Te pasaste', amount: libre, caption: libreCaption(libre, ingresos) }

  const categories: MonthlyCategoryRow[] = [...byCategory.entries()]
    .map(([id, row]) => ({
      id,
      name: row.name,
      icon: row.icon,
      count: row.count,
      realCost: row.realCost,
      pct: pctOfIncome(row.realCost, ingresos),
      expenseIds: row.expenseIds,
    }))
    .sort((a, b) => b.realCost - a.realCost || a.name.localeCompare(b.name, 'es'))

  return {
    ingresos,
    fijos,
    variables,
    ahorro,
    repartoAdelantado,
    sharedPaid,
    sharedMyShare,
    transferNet,
    libre,
    bar,
    rows,
    libreBlock,
    categories,
  }
}

export function categoryExpenseCountLabel(count: number): string {
  return count === 1 ? '1 gasto' : `${count} gastos`
}

export function formatReportPct(pct: number | null): string {
  return pct == null ? '—' : `${pct}%`
}

export function formatBreakdownAmount(row: Pick<MonthlyBreakdownRow, 'amount' | 'signedDisplay'>): string {
  const money = formatMoney(row.amount)
  if (row.signedDisplay) return `−${money}`
  return money
}
