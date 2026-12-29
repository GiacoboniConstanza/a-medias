import { describe, expect, it } from 'vitest'
import { checkedThisWeek, groupMemos, memoCounts, partnerPendingMemos, plantLine, type MemoItem } from './memos.ts'
import { enabledFromRows, moduleSwitchLocked, navFor, navForModules, toggleAllowed } from './modules.ts'

const memo = (patch: Partial<MemoItem> & Pick<MemoItem, 'id' | 'ownerId'>): MemoItem => ({
  text: 'Anotar',
  done: false,
  shared: false,
  updatedAt: '2026-10-27T15:00:00.000Z',
  labelIds: [],
  ...patch,
})

describe('filtro del menú', () => {
  it('con solo Finanzas el menú general es Inicio y Finanzas', () => {
    expect(navForModules(['finanzas']).map((item) => item.label)).toEqual(['Inicio', 'Finanzas'])
    expect(navForModules(enabledFromRows([])).map((item) => item.label)).toEqual(['Inicio', 'Finanzas'])
  })

  it('muestra Inicio y solo los módulos activos, en orden fijo', () => {
    expect(navForModules(['memos', 'finanzas']).map((item) => item.label)).toEqual(['Inicio', 'Finanzas', 'Memos'])
    expect(navForModules(['memos']).map((item) => ({ label: item.label, to: item.to }))).toEqual([
      { label: 'Inicio', to: '/' },
      { label: 'Memos', to: '/memos' },
    ])
  })

  it('con Finanzas y Memos el menú queda en Inicio, Finanzas y Memos', () => {
    expect(navForModules(['finanzas', 'memos']).map((item) => item.to)).toEqual(['/', '/finanzas', '/memos'])
  })
})

describe('menú según la pantalla', () => {
  it('sin hub muestra Finanzas y Resumen es /', () => {
    const nav = navFor('/', ['finanzas'])
    expect(nav.items.map((item) => item.label)).toEqual(['Resumen', 'Movimientos', 'Ahorros'])
    expect(nav.items[0]?.to).toBe('/')
    expect(nav.activeTo).toBe('/')
    expect(navFor('/finanzas', ['finanzas']).activeTo).toBe('/')
  })

  it('con hub el inicio es general y Resumen vive en /finanzas', () => {
    expect(navFor('/', ['finanzas', 'habitos']).items.map((item) => item.label)).toEqual(['Inicio', 'Finanzas', 'Hábitos'])
    const finance = navFor('/movimientos', ['finanzas', 'memos'])
    expect(finance.items[0]?.to).toBe('/finanzas')
    expect(finance.activeTo).toBe('/movimientos')
  })

  it('Gastos fijos, Informes, Mi año, comparar meses, Mi sueldo, reparto y Compartir marcan Resumen', () => {
    for (const path of [
      '/recordatorios',
      '/informes',
      '/mi-anio',
      '/mi-anio/comparar',
      '/sueldo',
      '/compartir',
      '/reparto',
      '/reparto/ayuda',
    ]) {
      expect(navFor(path, ['finanzas', 'memos']).activeTo).toBe('/finanzas')
    }
  })

  it('Cargar marca la pestaña de origen, o Resumen', () => {
    expect(navFor('/cargar', ['finanzas'], '/movimientos').activeTo).toBe('/movimientos')
    expect(navFor('/cargar', ['finanzas']).activeTo).toBe('/')
    expect(navFor('/cargar', ['finanzas', 'memos']).activeTo).toBe('/finanzas')
    expect(navFor('/cargar/gasto', ['finanzas'], '/movimientos').activeTo).toBe('/movimientos')
    expect(navFor('/cargar/plan', ['finanzas', 'memos']).activeTo).toBe('/finanzas')
  })

  it('Mis módulos usa el menú general con Inicio marcado', () => {
    const nav = navFor('/modulos', ['finanzas', 'comidas'])
    expect(nav.activeTo).toBe('/')
    expect(nav.items.map((item) => item.label)).toEqual(['Inicio', 'Finanzas', 'Comidas'])
  })

  it('Hábitos marca su módulo en el menú general', () => {
    const nav = navFor('/habitos', ['finanzas', 'habitos'])
    expect(nav.activeTo).toBe('/habitos')
    expect(nav.items[0]?.label).toBe('Inicio')
  })

  it('Comidas usa barra propia Día | Semana | Recetas (RC1 + M8)', () => {
    const enabled = ['finanzas', 'comidas'] as const
    const dia = navFor('/comidas', [...enabled])
    expect(dia.items.map((item) => item.label)).toEqual(['Día', 'Semana', 'Recetas'])
    expect(dia.activeTo).toBe('/comidas')
    expect(navFor('/comidas/semana', [...enabled]).activeTo).toBe('/comidas/semana')
    expect(navFor('/comidas/recetas', [...enabled]).activeTo).toBe('/comidas/recetas')
    expect(navFor('/comidas/recetas/nueva', [...enabled]).activeTo).toBe('/comidas/recetas')
    expect(navFor('/comidas/recetas/abc', [...enabled]).activeTo).toBe('/comidas/recetas')
    expect(navFor('/comidas/agregar', [...enabled], '/comidas/recetas').activeTo).toBe(
      '/comidas/recetas',
    )
    expect(navFor('/comidas/agregar', [...enabled], '/comidas/semana').activeTo).toBe(
      '/comidas/semana',
    )
    expect(navFor('/comidas/agregar', [...enabled]).activeTo).toBe('/comidas')
  })

  it('Medicamentos no entra al menú general y usa barra Tomas | Stock', () => {
    const enabled = ['finanzas', 'medicamentos'] as const
    expect(navForModules([...enabled]).map((item) => item.label)).toEqual(['Inicio', 'Finanzas'])
    const tomas = navFor('/medicamentos', [...enabled])
    expect(tomas.items.map((item) => item.label)).toEqual(['Tomas', 'Stock'])
    expect(tomas.activeTo).toBe('/medicamentos')
    expect(navFor('/medicamentos/stock', [...enabled]).activeTo).toBe('/medicamentos/stock')
    expect(navFor('/medicamentos/tratamientos', [...enabled]).activeTo).toBe('/medicamentos')
    expect(navFor('/medicamentos/dia/2026-11-10', [...enabled]).activeTo).toBe('/medicamentos')
    expect(navFor('/medicamentos/agregar', [...enabled], '/medicamentos/stock').activeTo).toBe(
      '/medicamentos/stock',
    )
    expect(navFor('/notificaciones', [...enabled]).items.map((item) => item.label)).toEqual([
      'Inicio',
      'Finanzas',
    ])
    expect(navFor('/notificaciones', [...enabled]).activeTo).toBe('/')
  })
})

describe('al menos un módulo activo', () => {
  it('no deja apagar el único', () => {
    expect(moduleSwitchLocked(['finanzas'], 'finanzas')).toBe(true)
    expect(toggleAllowed(['finanzas'], 'finanzas', false)).toBe('Tiene que quedar al menos un módulo activo')
    expect(toggleAllowed(['memos'], 'memos', false)).toBe('Tiene que quedar al menos un módulo activo')
  })

  it('deja apagar uno si queda otro prendido', () => {
    expect(moduleSwitchLocked(['finanzas', 'memos'], 'finanzas')).toBe(false)
    expect(toggleAllowed(['finanzas', 'memos'], 'finanzas', false)).toBeNull()
    expect(toggleAllowed(['finanzas', 'memos'], 'memos', false)).toBeNull()
  })

  it('prende Hábitos y lo suma al menú', () => {
    expect(toggleAllowed(['finanzas'], 'habitos', true)).toBeNull()
    expect(navForModules(['finanzas', 'habitos']).map((item) => item.label)).toEqual(['Inicio', 'Finanzas', 'Hábitos'])
  })

  it('prende Comidas y lo suma al menú', () => {
    expect(toggleAllowed(['finanzas'], 'comidas', true)).toBeNull()
    expect(navForModules(['finanzas', 'comidas']).map((item) => item.label)).toEqual(['Inicio', 'Finanzas', 'Comidas'])
  })

  it('sin filas, Finanzas sigue siendo el módulo de hoy', () => {
    expect(enabledFromRows([])).toEqual(['finanzas'])
    expect(enabledFromRows([{ module: 'finanzas', enabled: true }, { module: 'memos', enabled: false }])).toEqual([
      'finanzas',
    ])
    expect(enabledFromRows([{ module: 'finanzas', enabled: false }, { module: 'memos', enabled: true }])).toEqual([
      'memos',
    ])
  })
})

describe('memos del hub', () => {
  const items = [
    memo({ id: '1', ownerId: 'coty', shared: true, text: 'Gatos' }),
    memo({ id: '2', ownerId: 'coty', text: 'Turno' }),
    memo({ id: '3', ownerId: 'maru', shared: true, done: true, text: 'Hecho' }),
    memo({ id: '4', ownerId: 'maru', text: 'Privado de Maru' }),
  ]

  it('en el inicio de la otra solo entran los compartidos pendientes', () => {
    expect(partnerPendingMemos(items, 'maru').map((item) => item.id)).toEqual(['1'])
  })

  it('arma los grupos Con la otra y Solo vos', () => {
    const groups = groupMemos(items, 'coty')
    expect(groups.shared.map((item) => item.id)).toEqual(['1', '3'])
    expect(groups.solo.map((item) => item.id)).toEqual(['2'])
  })

  it('cuenta pendientes y los tachados de esta semana', () => {
    expect(memoCounts(items)).toEqual({ pending: 3, sharedPending: 1 })
    const now = new Date(2026, 9, 28)
    expect(
      checkedThisWeek(
        [
          memo({ id: 'a', ownerId: 'coty', done: true, updatedAt: '2026-10-27T15:00:00.000Z' }),
          memo({ id: 'b', ownerId: 'coty', done: true, updatedAt: '2026-10-20T15:00:00.000Z' }),
          memo({ id: 'c', ownerId: 'maru', done: true, updatedAt: '2026-10-27T15:00:00.000Z' }),
        ],
        'coty',
        now,
      ),
    ).toBe(1)
    expect(plantLine(2, 0).detail).toBe('Tenés 2 memos pendientes.')
  })

  it('con archivedAt el hub no cuenta pendientes archivados y la plantita sí cuenta tachados archivados', () => {
    const now = new Date(2026, 9, 28)
    const hubRows = [
      memo({ id: '1', ownerId: 'coty', shared: true }),
      memo({ id: '2', ownerId: 'coty', archivedAt: '2026-10-28T10:00:00.000Z' }),
      memo({
        id: '3',
        ownerId: 'coty',
        done: true,
        doneAt: '2026-10-27T12:00:00.000Z',
        archivedAt: '2026-10-28T11:00:00.000Z',
      }),
    ]
    expect(memoCounts(hubRows)).toEqual({ pending: 1, sharedPending: 1 })
    expect(checkedThisWeek(hubRows, 'coty', now)).toBe(1)
  })
})
