import { describe, expect, it } from 'vitest'
import {
  FINANCE_SETTINGS_ROWS,
  financeGearAriaCurrent,
  financeSettingsBackTo,
  financeTopBarLead,
  financeTopBarShowsModules,
  helpBackTo,
  helpPartnerName,
  yearBackTo,
} from './finance-nav.ts'
import { splitHelpCards } from './split-help.ts'
import { formatMoney } from './format.ts'

describe('FinanceTopBar', () => {
  it('con hub: crumb y sin flechita a módulos; con engranaje a Ajustes', () => {
    expect(financeTopBarLead(true)).toBe('crumb')
    expect(financeTopBarShowsModules(true)).toBe(false)
    expect(financeGearAriaCurrent('/movimientos')).toBeUndefined()
    expect(financeGearAriaCurrent('/ahorros')).toBeUndefined()
    expect(financeGearAriaCurrent('/ajustes')).toBe('page')
  })

  it('sin hub: saludo y flechita a módulos', () => {
    expect(financeTopBarLead(false)).toBe('greeting')
    expect(financeTopBarShowsModules(false)).toBe(true)
  })
})

describe('Ajustes · Cómo funciona', () => {
  it('incluye la fila que lleva a la ayuda', () => {
    const help = FINANCE_SETTINGS_ROWS.find((row) => row.label === 'Cómo funciona')
    expect(help).toEqual({ to: '/reparto/ayuda', label: 'Cómo funciona', icon: 'circle-info' })
    expect(FINANCE_SETTINGS_ROWS.map((row) => row.to)).toEqual([
      '/reparto',
      '/sueldo',
      '/ajustes/categorias',
      '/reparto/ayuda',
    ])
  })
})

describe('Volver', () => {
  it('Reparto y Sueldo vuelven a Ajustes', () => {
    expect(financeSettingsBackTo()).toBe('/ajustes')
  })

  it('Mi año vuelve a Finanzas', () => {
    expect(yearBackTo()).toBe('/finanzas')
  })

  it('ayuda: Volver según origen o Reparto', () => {
    expect(helpBackTo('/ajustes')).toBe('/ajustes')
    expect(helpBackTo('/reparto')).toBe('/reparto')
    expect(helpBackTo(undefined)).toBe('/reparto')
    expect(helpBackTo(null)).toBe('/reparto')
    expect(helpBackTo('//evil')).toBe('/reparto')
  })
})

describe('ayuda sin nombres fijos', () => {
  it('usa el display_name de la compañera y formatMoney', () => {
    expect(helpPartnerName('  Lucía  ')).toBe('Lucía')
    expect(helpPartnerName(null)).toBe('tu compañera')
    const cards = splitHelpCards('Lucía')
    const saldo = cards[1]
    expect(saldo?.title).toBe('El saldo entre ustedes')
    expect(saldo?.body).toContain('transferencias sin saldar')
    expect(saldo?.example).toContain(formatMoney(60_000))
    expect(saldo?.example).toContain(formatMoney(40_000))
    expect(saldo?.example).toContain('Lucía')
    expect(saldo?.example).toContain(`Lucía te debe ${formatMoney(40_000)}`)
    const all = cards.map((card) => JSON.stringify(card)).join(' ')
    expect(all).not.toMatch(/\bMaru\b|\bCoty\b/)
  })
})
