import { describe, expect, it } from 'vitest'
import { monthPocket } from './derive.ts'
import { normalizeMoney } from './format.ts'
import { homeAccountingCard } from './home-card.ts'
import {
  buildMonthlyReport,
  expenseRealCost,
  fixedExpenseIdSet,
  formatReportPct,
  type MonthlyReportExpense,
} from './monthly-report.ts'
import { loanMonthEffect } from './transfers.ts'

const coty = 'coty'
const maru = 'maru'
const month = '2026-12-01'
const split50 = { [coty]: 50, [maru]: 50 } as const

function expense(
  partial: Partial<MonthlyReportExpense> & Pick<MonthlyReportExpense, 'id' | 'amount'>,
): MonthlyReportExpense {
  return {
    isShared: false,
    ownerId: coty,
    payerId: coty,
    categoryId: 'cat-var',
    title: 'Gasto',
    ...partial,
  }
}

describe('informe mensual', () => {
  it('reconcilia libre con Te quedan (homeAccountingCard.remaining)', () => {
    const expenses: MonthlyReportExpense[] = [
      expense({ id: 'f1', amount: 40_000, categoryId: 'cat-fijo', title: 'Alquiler' }),
      expense({ id: 'v1', amount: 20_000, categoryId: 'cat-var', title: 'Super' }),
      expense({
        id: 's1',
        amount: 30_000,
        isShared: true,
        ownerId: coty,
        payerId: coty,
        categoryId: 'cat-shared',
        title: 'Luz',
      }),
    ]
    const fixed = [{ payment: { id: 'p1', paidOn: month, payerId: coty, amount: 40_000, expenseId: 'f1' } }]
    const transfers = [{ fromId: coty, toId: maru, amount: 5_000, period: month }]
    const effect = loanMonthEffect(coty, month, transfers)
    const report = buildMonthlyReport({
      meId: coty,
      base: 500_000,
      extras: 50_000,
      expenses,
      fixed,
      splitPercents: split50,
      savedIn: 10_000,
      savedOut: 0,
      transferEffect: effect,
      categories: [
        { id: 'cat-fijo', name: 'Casa', icon: 'house' },
        { id: 'cat-var', name: 'Super', icon: 'cart-shopping' },
        { id: 'cat-shared', name: 'Servicios', icon: 'bolt' },
      ],
    })

    const privateSpent = 60_000
    const sharedPaid = 30_000
    const pocket = monthPocket({
      base: 500_000,
      privateSpent,
      sharedPaid,
      extras: 50_000,
      savedIn: 10_000,
      savedOut: 0,
    })
    const card = homeAccountingCard(pocket, effect, 'Maru')

    expect(report.ingresos).toBe(550_000)
    expect(report.fijos).toBe(40_000)
    expect(report.variables).toBe(normalizeMoney(20_000 + 15_000))
    expect(report.ahorro).toBe(10_000)
    expect(report.sharedMyShare).toBe(15_000)
    expect(report.repartoAdelantado).toBe(normalizeMoney(30_000 - 15_000 - effect.net))
    expect(report.libre).toBe(card.remaining)
    expect(
      normalizeMoney(report.ingresos - (report.fijos + report.variables + report.ahorro + report.repartoAdelantado)),
    ).toBe(card.remaining)
  })

  it('estado positivo Libre y negativo Te pasaste', () => {
    const positive = buildMonthlyReport({
      meId: coty,
      base: 100_000,
      extras: 0,
      expenses: [expense({ id: 'v1', amount: 20_000 })],
      fixed: [],
      splitPercents: split50,
      savedIn: 0,
      savedOut: 0,
      transferEffect: { net: 0 },
      categories: [{ id: 'cat-var', name: 'Super', icon: 'cart-shopping' }],
    })
    expect(positive.libre).toBe(80_000)
    expect(positive.libreBlock.kind).toBe('libre')
    expect(positive.libreBlock.label).toBe('Libre')

    const negative = buildMonthlyReport({
      meId: coty,
      base: 10_000,
      extras: 0,
      expenses: [expense({ id: 'v1', amount: 25_000 })],
      fixed: [],
      splitPercents: split50,
      savedIn: 0,
      savedOut: 0,
      transferEffect: { net: 0 },
      categories: [{ id: 'cat-var', name: 'Super', icon: 'cart-shopping' }],
    })
    expect(negative.libre).toBe(-15_000)
    expect(negative.libreBlock.kind).toBe('pasado')
    expect(negative.libreBlock.label).toBe('Te pasaste')
    expect(negative.bar.some((segment) => segment.id === 'libre')).toBe(false)
  })

  it('D2: repartoAdelantado === 0 oculta la fila', () => {
    const report = buildMonthlyReport({
      meId: coty,
      base: 100_000,
      extras: 0,
      expenses: [
        expense({
          id: 's1',
          amount: 20_000,
          isShared: true,
          payerId: coty,
          categoryId: 'cat-shared',
        }),
        expense({
          id: 's2',
          amount: 20_000,
          isShared: true,
          payerId: maru,
          ownerId: maru,
          categoryId: 'cat-shared',
        }),
      ],
      fixed: [],
      splitPercents: split50,
      savedIn: 0,
      savedOut: 0,
      transferEffect: { net: 0 },
      categories: [{ id: 'cat-shared', name: 'Servicios', icon: 'bolt' }],
    })
    expect(report.sharedPaid).toBe(20_000)
    expect(report.sharedMyShare).toBe(20_000)
    expect(report.repartoAdelantado).toBe(0)
    expect(report.rows.find((row) => row.id === 'reparto')?.hidden).toBe(true)
  })

  it('D3: ingresos === 0 → pct null (—)', () => {
    const report = buildMonthlyReport({
      meId: coty,
      base: 0,
      extras: 0,
      expenses: [expense({ id: 'v1', amount: 5_000 })],
      fixed: [],
      splitPercents: split50,
      savedIn: 0,
      savedOut: 0,
      transferEffect: { net: 0 },
      categories: [{ id: 'cat-var', name: 'Super', icon: 'cart-shopping' }],
    })
    expect(report.ingresos).toBe(0)
    expect(report.rows.every((row) => row.pct === null)).toBe(true)
    expect(report.categories.every((row) => row.pct === null)).toBe(true)
    expect(formatReportPct(null)).toBe('—')
    expect(report.libreBlock.caption).toBe('Sin ingresos cargados')
  })

  it('D4: categorías ordenadas por costo real y conteo correcto', () => {
    const report = buildMonthlyReport({
      meId: coty,
      base: 200_000,
      extras: 0,
      expenses: [
        expense({ id: 'a1', amount: 10_000, categoryId: 'comida' }),
        expense({ id: 'a2', amount: 5_000, categoryId: 'comida' }),
        expense({
          id: 'b1',
          amount: 40_000,
          isShared: true,
          payerId: maru,
          ownerId: maru,
          categoryId: 'casa',
        }),
        expense({ id: 'c1', amount: 1_000, categoryId: 'otros' }),
      ],
      fixed: [],
      splitPercents: split50,
      savedIn: 0,
      savedOut: 0,
      transferEffect: { net: 0 },
      categories: [
        { id: 'comida', name: 'Comida', icon: 'utensils' },
        { id: 'casa', name: 'Casa', icon: 'house' },
        { id: 'otros', name: 'Otros', icon: 'ellipsis' },
      ],
    })
    expect(report.categories.map((row) => row.id)).toEqual(['casa', 'comida', 'otros'])
    expect(report.categories[0]).toMatchObject({ realCost: 20_000, count: 1, name: 'Casa' })
    expect(report.categories[1]).toMatchObject({ realCost: 15_000, count: 2, name: 'Comida' })
    expect(report.categories[2]).toMatchObject({ realCost: 1_000, count: 1, name: 'Otros' })
    expect(expenseRealCost(expense({ id: 'x', amount: 40_000, isShared: true, payerId: maru, ownerId: maru }), coty, split50)).toBe(
      20_000,
    )
    expect(fixedExpenseIdSet([{ payment: { id: 'p', paidOn: month, payerId: coty, amount: 1, expenseId: 'f1' } }]).has('f1')).toBe(
      true,
    )
  })

  it('Debés del reparto cuando la compañera adelantó', () => {
    const report = buildMonthlyReport({
      meId: coty,
      base: 100_000,
      extras: 0,
      expenses: [
        expense({
          id: 's1',
          amount: 40_000,
          isShared: true,
          payerId: maru,
          ownerId: maru,
          categoryId: 'casa',
        }),
      ],
      fixed: [],
      splitPercents: split50,
      savedIn: 0,
      savedOut: 0,
      transferEffect: { net: 0 },
      categories: [{ id: 'casa', name: 'Casa', icon: 'house' }],
    })
    expect(report.repartoAdelantado).toBe(-20_000)
    const row = report.rows.find((item) => item.id === 'reparto')
    expect(row?.hidden).toBe(false)
    expect(row?.label).toBe('Debés del reparto')
    expect(row?.signedDisplay).toBe(true)
    expect(row?.note).toBe('Todavía no salió de tu bolsillo')
  })
})
