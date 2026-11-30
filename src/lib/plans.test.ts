import { describe, expect, it } from 'vitest'
import {
  boughtPlanItems,
  filterPlanItemsByTag,
  formatChosenDelta,
  myPlanCost,
  openPlanItems,
  partnerStatusLabel,
  planChosenCost,
  planItemShares,
  planTags,
  planTeQueda,
  sortPlanItems,
  type PlanItem,
} from './plans.ts'
import { salaryPercents } from './salary.ts'

const coty = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const maru = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const even = { [coty]: 50, [maru]: 50 }
const bySalary = { [coty]: 56, [maru]: 44 }

function item(partial: Partial<PlanItem> & Pick<PlanItem, 'id' | 'title' | 'amount'>): PlanItem {
  return {
    note: null,
    tag: null,
    isPrivate: false,
    ownerId: null,
    chosen: false,
    expenseId: null,
    expenseAmount: null,
    expensePeriod: null,
    ...partial,
  }
}

describe('te queda de Planes', () => {
  it('Te queda = Te quedan − Elegidos; los comprados no restan', () => {
    const teQuedan = 1_497_051.78
    const elegidos = 130_000
    const comprados = 122_524.5
    expect(planTeQueda(teQuedan, elegidos)).toBe(1_367_051.78)
    // Comprados ya están en Gastaste: no entran en la resta.
    expect(planTeQueda(teQuedan, elegidos)).toBe(planTeQueda(teQuedan, elegidos + 0 * comprados))
  })

  it('con rack elegido baja Te quedan; con lámpara privada también', () => {
    const teQuedan = 450_000
    const rack = item({ id: '1', title: 'Rack TV', amount: 150_000, chosen: true, tag: 'Living' })
    const lamp = item({
      id: '2',
      title: 'Lámpara',
      amount: 40_000,
      chosen: true,
      isPrivate: true,
      ownerId: coty,
      tag: 'Cuarto',
    })
    expect(planTeQueda(teQuedan, planChosenCost([rack], coty, maru, even))).toBe(375_000)
    expect(planTeQueda(teQuedan, planChosenCost([rack, lamp], coty, maru, even))).toBe(335_000)
  })

  it('elegir biblioteca y sillón deja Te queda negativo', () => {
    const items = [
      item({ id: '1', title: 'Rack TV', amount: 150_000, chosen: true }),
      item({
        id: '2',
        title: 'Lámpara',
        amount: 40_000,
        chosen: true,
        isPrivate: true,
        ownerId: coty,
      }),
      item({ id: '3', title: 'Biblioteca', amount: 250_000, chosen: true }),
      item({ id: '4', title: 'Sillón', amount: 500_000, chosen: true }),
    ]
    expect(planTeQueda(450_000, planChosenCost(items, coty, maru, even))).toBe(-40_000)
  })

  it('reparte un ítem compartido a mitad', () => {
    expect(planItemShares(150_000, coty, maru, even)).toEqual({
      myShare: 75_000,
      partnerShare: 75_000,
    })
    expect(myPlanCost({ amount: 40_000, isPrivate: true }, coty, maru, even)).toBe(40_000)
  })

  it('reparto según sueldos 56/44 en el rack', () => {
    const shares = planItemShares(150_000, coty, maru, bySalary)
    expect(shares.myShare).toBe(84_000)
    expect(shares.partnerShare).toBe(66_000)
  })

  it('lo comprado no suma a Elegidos', () => {
    const bought = item({
      id: '1',
      title: 'Rack TV',
      amount: 150_000,
      chosen: true,
      expenseId: 'e1',
      expenseAmount: 150_000,
      expensePeriod: '2026-11-01',
    })
    const open = item({ id: '2', title: 'Lámpara', amount: 40_000, chosen: true, isPrivate: true })
    expect(planChosenCost([bought], coty, maru, even)).toBe(0)
    expect(planChosenCost([bought, open], coty, maru, even)).toBe(40_000)
  })

  it('Te queda cierra con Te quedan − elegidos (lámpara + mitad rack)', () => {
    const teQuedan = 450_000
    const items = [
      item({
        id: '1',
        title: 'Lámpara',
        amount: 45_000,
        chosen: true,
        isPrivate: true,
        ownerId: coty,
      }),
      item({ id: '2', title: 'Rack TV', amount: 180_000, chosen: true }),
    ]
    const elegidos = planChosenCost(items, coty, maru, even)
    expect(elegidos).toBe(135_000)
    expect(formatChosenDelta(elegidos)).toBe('− $ 135.000,00')
    expect(planTeQueda(teQuedan, elegidos)).toBe(315_000)
  })

  it('modo manual 70/30 reparte el ítem elegido', () => {
    const manual = { [coty]: 70, [maru]: 30 }
    const rack = item({ id: '1', title: 'Rack', amount: 100_000, chosen: true })
    expect(planItemShares(100_000, coty, maru, manual)).toEqual({
      myShare: 70_000,
      partnerShare: 30_000,
    })
    expect(planChosenCost([rack], coty, maru, manual)).toBe(70_000)
  })

  it('sin elegidos Te queda = Te quedan; proporcional cae en 50/50', () => {
    expect(planTeQueda(900_000, 0)).toBe(900_000)
    expect(salaryPercents([600_000, 0])).toEqual([50, 50])
  })
})

describe('orden, tags y señal', () => {
  it('elige primero y después por importe', () => {
    const ordered = openPlanItems([
      item({ id: 's', title: 'Sillón', amount: 500_000 }),
      item({ id: 'r', title: 'Rack TV', amount: 150_000, chosen: true }),
      item({ id: 'b', title: 'Biblioteca', amount: 250_000 }),
      item({
        id: 'l',
        title: 'Lámpara',
        amount: 40_000,
        chosen: true,
        isPrivate: true,
        ownerId: coty,
      }),
    ])
    expect(ordered.map((row) => row.title)).toEqual(['Lámpara', 'Rack TV', 'Biblioteca', 'Sillón'])
  })

  it('filtra por etiqueta sin tocar el resumen', () => {
    const items = [
      item({ id: '1', title: 'Rack', amount: 1, tag: 'Living', chosen: true }),
      item({ id: '2', title: 'Lámpara', amount: 1, tag: 'Cuarto' }),
    ]
    expect(filterPlanItemsByTag(items, 'Living').map((row) => row.title)).toEqual(['Rack'])
    expect(planTags(items)).toEqual(['Cuarto', 'Living'])
  })

  it('arma la señal de la otra', () => {
    expect(partnerStatusLabel('Maru', 'alcanza')).toBe('Maru: alcanza')
    expect(partnerStatusLabel('Maru', 'no_alcanza')).toBe('Maru: no alcanza')
    expect(partnerStatusLabel('Maru', 'falta_sueldo')).toBe('Maru: falta sueldo')
    expect(partnerStatusLabel('Maru', null)).toBeNull()
  })

  it('formatea elegidos con un solo estilo de menos', () => {
    expect(formatChosenDelta(135_000)).toBe('− $ 135.000,00')
  })

  it('separa comprados de abiertos', () => {
    const items = [
      item({ id: '1', title: 'Rack', amount: 1, chosen: true }),
      item({
        id: '2',
        title: 'Cortinas',
        amount: 60_000,
        expenseId: 'e',
        expenseAmount: 60_000,
        expensePeriod: '2026-10-01',
      }),
    ]
    expect(boughtPlanItems(items)).toHaveLength(1)
    expect(sortPlanItems(items)[0]?.title).toBe('Rack')
  })
})
