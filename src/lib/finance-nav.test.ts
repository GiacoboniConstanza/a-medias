import { describe, expect, it } from 'vitest'
import {
  FINANCE_SETTINGS_ROWS,
  REMINDERS_MONTH_AS_HEADING,
  compareMonthsBackTo,
  financeGearAriaCurrent,
  financeHomeBackTo,
  financeSettingsBackTo,
  financeTopBarLead,
  financeTopBarShowsModules,
  helpBackTo,
  helpPartnerName,
  savingDetailBackTo,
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

describe('segundo nivel', () => {
  it('topbar + fila de título: Volver a Resumen / Ajustes / ayuda', () => {
    expect(financeHomeBackTo(true)).toBe('/finanzas')
    expect(financeHomeBackTo(false)).toBe('/')
    expect(financeSettingsBackTo()).toBe('/ajustes')
    expect(yearBackTo()).toBe('/finanzas')
    expect(helpBackTo('/ajustes')).toBe('/ajustes')
    expect(helpBackTo('/reparto')).toBe('/reparto')
  })

  it('Gastos fijos: un solo h1 (mes sin heading) y destinos de detalle/comparar', () => {
    expect(REMINDERS_MONTH_AS_HEADING).toBe(false)
    expect(savingDetailBackTo()).toBe('/ahorros')
    expect(compareMonthsBackTo()).toBe('/informes?vista=anual')
  })
})

describe('Ajustes · Cómo funciona', () => {
  it('incluye la fila que lleva a la ayuda y la meta de ahorro', () => {
    const help = FINANCE_SETTINGS_ROWS.find((row) => row.label === 'Cómo funciona')
    expect(help).toEqual({ to: '/reparto/ayuda', label: 'Cómo funciona', icon: 'circle-info' })
    expect(FINANCE_SETTINGS_ROWS.find((row) => 'action' in row && row.action === 'saving-goal')).toEqual({
      id: 'meta-ahorro',
      label: 'Meta de ahorro',
      icon: 'bullseye',
      action: 'saving-goal',
    })
    expect(
      FINANCE_SETTINGS_ROWS.filter((row): row is Extract<(typeof FINANCE_SETTINGS_ROWS)[number], { to: string }> =>
        'to' in row,
      ).map((row) => row.to),
    ).toEqual(['/reparto', '/sueldo', '/ajustes/categorias', '/reparto/ayuda'])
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
  it('tarjeta del saldo usa plantilla con {variables}, sin Maru/Coty', () => {
    expect(helpPartnerName('  Lucía  ')).toBe('Lucía')
    expect(helpPartnerName(null)).toBe('tu compañera')
    const cards = splitHelpCards('Lucía')
    const saldo = cards[1]
    expect(saldo?.title).toBe('El saldo entre ustedes')
    const text = (saldo?.breakdown ?? []).map((line) => line.text).join('\n')
    expect(text).toContain('{otro_usuario}')
    expect(text).toContain('{transf_enviadas}')
    expect(text).toContain('{saldo_final}')
    expect(text).not.toMatch(/\bMaru\b|\bCoty\b/)
    expect(text).not.toContain(formatMoney(60_000))
  })
})
