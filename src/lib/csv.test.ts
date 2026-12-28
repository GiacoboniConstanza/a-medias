import { describe, expect, it } from 'vitest'
import type { ExpenseItem, ExtraItem, SavingItem, SavingMove } from './api.ts'
import {
  MOVEMENTS_CSV_HEADER,
  buildMovementsCsv,
  csvCell,
  csvMoney,
  splitEstadoLabel,
  type CsvSettlement,
  type MovementsCsvInput,
} from './csv.ts'
import type { SalaryPoint } from './salary.ts'
import type { Transfer } from './transfers.ts'

const coty = 'coty'
const maru = 'maru'
const names = { [coty]: 'Coty', [maru]: 'Maru' }

function expense(partial: Partial<ExpenseItem> & Pick<ExpenseItem, 'id' | 'amount'>): ExpenseItem {
  return {
    title: 'Gasto',
    spentOn: '2026-11-10',
    period: '2026-11-01',
    isShared: false,
    paidFromBag: false,
    payerId: coty,
    ownerId: coty,
    categoryId: 'cat-1',
    notes: null,
    mpOperationId: null,
    ...partial,
  }
}

function transfer(partial: Partial<Transfer> & Pick<Transfer, 'id' | 'amount'>): Transfer {
  return {
    fromId: coty,
    toId: maru,
    transferredOn: '2026-11-12',
    period: '2026-11-01',
    notes: null,
    createdBy: coty,
    mpOperationId: null,
    settlementId: null,
    closedAt: null,
    closedSettlementId: null,
    ...partial,
  }
}

function baseInput(patch: Partial<MovementsCsvInput> = {}): MovementsCsvInput {
  return {
    meId: coty,
    names,
    salaryPeriods: [],
    salaryHistory: [],
    extras: [],
    expenses: [],
    categories: [{ id: 'cat-1', name: 'Super', icon: 'cart-shopping' }],
    transfers: [],
    savings: [],
    savingMoves: [],
    settlements: [],
    splitByPeriod: { '2026-11-01': { [coty]: 50, [maru]: 50 } },
    ...patch,
  }
}

function linesOf(csv: string): string[] {
  return csv.replace(/^\uFEFF/, '').split('\n')
}

describe('buildMovementsCsv', () => {
  it('incluye BOM UTF-8 y las 13 columnas exactas', () => {
    const csv = buildMovementsCsv(baseInput())
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(linesOf(csv)[0]).toBe(MOVEMENTS_CSV_HEADER)
    expect(MOVEMENTS_CSV_HEADER.split(',')).toHaveLength(13)
  })

  it('escapa RFC 4180 (coma, comillas y saltos de línea)', () => {
    expect(csvCell('hola')).toBe('hola')
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('dice "hola"')).toBe('"dice ""hola"""')
    expect(csvCell('linea1\nlinea2')).toBe('"linea1\nlinea2"')
    expect(csvCell('retorno\r')).toBe('"retorno\r"')
    expect(csvMoney(1234.5)).toBe('1234.50')

    const csv = buildMovementsCsv(
      baseInput({
        expenses: [
          expense({
            id: 'e1',
            amount: 10,
            title: 'Pan, leche',
            notes: 'dijo "ok"\nluego',
          }),
        ],
      }),
    )
    expect(csv).toContain('"Pan, leche"')
    expect(csv).toContain('"dijo ""ok""\nluego"')
  })

  it('incluye todos los tipos de movimiento', () => {
    const salaryHistory: SalaryPoint[] = [
      { id: 's1', amount: 900_000, effectiveFrom: '2026-11-01', createdAt: '2026-11-01T10:00:00Z' },
    ]
    const extras: ExtraItem[] = [
      { id: 'x1', label: 'Freelance', amount: 50_000, receivedOn: '2026-11-05', notes: null, mpOperationId: null },
    ]
    const savings: SavingItem[] = [
      {
        id: 'bag-1',
        householdId: 'h1',
        name: 'Viaje',
        icon: 'plane',
        target: null,
        targetDate: null,
        isShared: false,
        ownerId: coty,
        archivedAt: null,
        openings: [],
      },
    ]
    const savingMoves: SavingMove[] = [
      {
        id: 'm1',
        savingId: 'bag-1',
        householdId: 'h1',
        userId: coty,
        kind: 'aporte',
        amount: 20_000,
        spentOn: '2026-11-08',
        period: '2026-11-01',
        title: null,
        notes: null,
      },
      {
        id: 'm2',
        savingId: 'bag-1',
        householdId: 'h1',
        userId: coty,
        kind: 'retiro',
        amount: 5_000,
        spentOn: '2026-11-20',
        period: '2026-11-01',
        title: 'Sacar',
        notes: null,
      },
    ]
    const settlements: CsvSettlement[] = [
      {
        id: 'set-1',
        month: '2026-11-01',
        amount: 12_000,
        expectedAmount: 12_000,
        settledAt: '2026-12-01T12:00:00.000Z',
        debtorId: maru,
        creditorId: coty,
      },
    ]
    const csv = buildMovementsCsv(
      baseInput({
        salaryPeriods: ['2026-11-01'],
        salaryHistory,
        extras,
        expenses: [
          expense({ id: 'p1', amount: 3_000, title: 'Café', isShared: false }),
          expense({
            id: 'c1',
            amount: 40_000,
            title: 'Luz',
            isShared: true,
            payerId: maru,
            ownerId: maru,
            spentOn: '2026-11-15',
          }),
        ],
        transfers: [
          transfer({ id: 't-open', amount: 8_000, transferredOn: '2026-11-12' }),
          transfer({
            id: 't-closed',
            amount: 4_000,
            transferredOn: '2026-11-18',
            closedAt: '2026-12-01T00:00:00Z',
            settlementId: 'set-1',
          }),
        ],
        savings,
        savingMoves,
        settlements,
      }),
    )
    const body = linesOf(csv).slice(1).join('\n')
    expect(body).toContain('Ingreso,Sueldo base')
    expect(body).toContain('Vigente en el período')
    expect(body).toContain('Ingreso,Extra')
    expect(body).toContain('Gasto personal')
    expect(body).toContain('Gasto compartido')
    expect(body).toContain(splitEstadoLabel(names, { [coty]: 50, [maru]: 50 }))
    expect(body).toContain('Transferencia,Transferencia entre hogar')
    expect(body).toContain(',Abierta,')
    expect(body).toContain(',Saldada,')
    expect(body).toContain('Ahorro,Aporte')
    expect(body).toContain('Ahorro,Retiro')
    expect(body).toContain('Liquidación,Cierre de mes')
    expect(body).toContain(',Saldado,')
  })

  it('ordena por fecha, período y tipo en exportación multi-mes', () => {
    const csv = buildMovementsCsv(
      baseInput({
        salaryPeriods: ['2026-10-01', '2026-11-01'],
        salaryHistory: [
          { id: 's-oct', amount: 100, effectiveFrom: '2026-10-01', createdAt: '2026-10-01T00:00:00Z' },
          { id: 's-nov', amount: 200, effectiveFrom: '2026-11-01', createdAt: '2026-11-01T00:00:00Z' },
        ],
        extras: [
          { id: 'x-nov', label: 'Extra nov', amount: 10, receivedOn: '2026-11-03', notes: null, mpOperationId: null },
          { id: 'x-oct', label: 'Extra oct', amount: 10, receivedOn: '2026-10-15', notes: null, mpOperationId: null },
        ],
        expenses: [
          expense({ id: 'e-nov', amount: 5, spentOn: '2026-11-02', period: '2026-11-01', title: 'Nov' }),
          expense({ id: 'e-oct', amount: 5, spentOn: '2026-10-20', period: '2026-10-01', title: 'Oct' }),
        ],
        splitByPeriod: {
          '2026-10-01': { [coty]: 50, [maru]: 50 },
          '2026-11-01': { [coty]: 50, [maru]: 50 },
        },
      }),
    )
    const fechas = linesOf(csv)
      .slice(1)
      .map((line) => line.split(',')[0])
    expect(fechas).toEqual([...fechas].sort((a, b) => a.localeCompare(b)))
    expect(fechas[0]).toBe('2026-10-01')
  })

  it('excluye paid_from_bag igual que el resto de la app', () => {
    const csv = buildMovementsCsv(
      baseInput({
        expenses: [
          expense({ id: 'bag', amount: 99, title: 'De la bolsa', paidFromBag: true }),
          expense({ id: 'ok', amount: 11, title: 'Visible' }),
        ],
      }),
    )
    expect(csv).not.toContain('De la bolsa')
    expect(csv).toContain('Visible')
  })
})
