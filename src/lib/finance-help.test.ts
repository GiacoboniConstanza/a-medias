import { describe, expect, it } from 'vitest'
import {
  FINANCE_HELP_IDS,
  financeHelpPartnerLabel,
  resolveFinanceHelp,
  type FinanceHelpId,
} from './finance-help.ts'

describe('finance-help', () => {
  it('expone una entrada por cada id listado', () => {
    expect(FINANCE_HELP_IDS).toHaveLength(17)
    for (const id of FINANCE_HELP_IDS) {
      const help = resolveFinanceHelp(id, 'Maru')
      expect(help.title, id).toBeTypeOf('string')
      expect(help.intro, id).toBeTruthy()
      expect(help.whatYouSee.length, id).toBeGreaterThan(0)
    }
  })

  it('financeHelpPartnerLabel recorta o usa el fallback', () => {
    expect(financeHelpPartnerLabel('  Maru  ')).toBe('Maru')
    expect(financeHelpPartnerLabel('')).toBe('tu compañera')
    expect(financeHelpPartnerLabel(null)).toBe('tu compañera')
    expect(financeHelpPartnerLabel(undefined)).toBe('tu compañera')
  })

  it('reemplaza {compañera} en todos los strings', () => {
    const help = resolveFinanceHelp('movimientos', 'Maru')
    expect(help.tip).toContain('Maru')
    expect(help.tip).not.toContain('{compañera}')
  })

  it('howItWorksLink solo en resumen y reparto', () => {
    expect(resolveFinanceHelp('resumen', 'Maru').howItWorksLink).toBe(true)
    expect(resolveFinanceHelp('reparto', 'Maru').howItWorksLink).toBe(true)
    for (const id of FINANCE_HELP_IDS) {
      if (id === 'resumen' || id === 'reparto') continue
      expect(resolveFinanceHelp(id, 'Maru').howItWorksLink, id).toBeUndefined()
    }
  })

  it('cargar-paso2 filtra Según el tipo por movementType', () => {
    const all = resolveFinanceHelp('cargar-paso2', 'Maru')
    expect(all.title).toBe('Nuevo movimiento')
    expect(all.subsections?.[0]?.title).toBe('Según el tipo')
    expect(all.subsections?.[0]?.items).toHaveLength(7)

    const gasto = resolveFinanceHelp('cargar-paso2', 'Maru', {
      movementType: 'gasto',
      titleOverride: 'Nuevo gasto',
    })
    expect(gasto.title).toBe('Nuevo gasto')
    expect(gasto.subsections?.[0]?.items).toHaveLength(1)
    expect(gasto.subsections?.[0]?.items[0]?.text.startsWith('Gasto:')).toBe(true)
    expect(gasto.tip).toContain('Maru')
  })

  it('ahorro-detalle y gasto-fijo-form respetan titleOverride', () => {
    expect(resolveFinanceHelp('ahorro-detalle', 'Maru', { titleOverride: 'Viaje' }).title).toBe('Viaje')
    expect(resolveFinanceHelp('gasto-fijo-form', 'Maru').title).toBe('Editar gasto fijo')
    expect(
      resolveFinanceHelp('gasto-fijo-form', 'Maru', { titleOverride: 'Editar cuotas' }).title,
    ).toBe('Editar cuotas')
  })

  it('gastos-fijos tiene subsection de recordatorios y no example', () => {
    const help = resolveFinanceHelp('gastos-fijos', 'Maru')
    expect(help.example).toBeUndefined()
    expect(help.subsections?.[0]?.title).toBe('Qué ves en “Mis recordatorios”')
    expect(help.subsections?.[0]?.items.length).toBe(6)
  })

  it('categorias tiene tip y steps, sin example', () => {
    const help = resolveFinanceHelp('categorias', 'Maru')
    expect(help.example).toBeUndefined()
    expect(help.tip).toBeTruthy()
    expect(help.steps).toHaveLength(4)
  })

  it('cubre todos los FinanceHelpId del union', () => {
    const ids: FinanceHelpId[] = [...FINANCE_HELP_IDS]
    expect(new Set(ids).size).toBe(17)
  })
})
