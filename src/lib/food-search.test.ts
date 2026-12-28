import { describe, expect, it } from 'vitest'
import {
  expandSearchTerms,
  filterByFoodSearch,
  matchesSearch,
  normalizeSearch,
  termInHaystack,
} from './food-search.ts'

describe('normalizeSearch', () => {
  it('saca tildes, diéresis, mayúsculas y espacios de más', () => {
    expect(normalizeSearch('  Jamón  Cocido ')).toBe('jamon cocido')
    expect(normalizeSearch('Ñoquis')).toBe('noquis')
    expect(normalizeSearch('pingüino')).toBe('pinguino')
    expect(normalizeSearch('ATÚN')).toBe('atun')
  })

  it('trata ñ y n como equivalentes al normalizar', () => {
    expect(normalizeSearch('ñoquis')).toBe(normalizeSearch('noquis'))
    expect(normalizeSearch('boloñesa')).toBe(normalizeSearch('bolonesa'))
  })
})

describe('expandSearchTerms (sinónimos AR)', () => {
  it('expande muzza / mozarella / muzzarella', () => {
    const fromMuzza = expandSearchTerms('muzza')
    expect(fromMuzza).toEqual(
      expect.arrayContaining(['muzza', 'muza', 'mozzarella', 'muzzarella', 'mozarella']),
    )
    expect(expandSearchTerms('mozarella')).toEqual(
      expect.arrayContaining(['muzza', 'muzzarella', 'mozarella']),
    )
  })

  it('expande milanga, sanguche, napo, chori, empa', () => {
    expect(expandSearchTerms('milanga')).toEqual(expect.arrayContaining(['milanga', 'mila', 'milanesa']))
    expect(expandSearchTerms('sanguche')).toEqual(
      expect.arrayContaining(['sanguche', 'sandwich', 'sanguchito']),
    )
    expect(expandSearchTerms('napo')).toEqual(expect.arrayContaining(['napo', 'napolitana']))
    expect(expandSearchTerms('chori')).toEqual(expect.arrayContaining(['chori', 'choripan', 'chorizo']))
    expect(expandSearchTerms('empa')).toEqual(expect.arrayContaining(['empa', 'empanada']))
  })

  it('expande noquis aunque se escriba con ñ', () => {
    expect(expandSearchTerms('ñoquis')).toEqual(expect.arrayContaining(['noquis']))
    expect(expandSearchTerms('noquis')).toEqual(expect.arrayContaining(['noquis']))
  })
})

describe('matchesSearch sobre recetas y alimentos', () => {
  const recipes = [
    'Empanada de jamón y queso',
    'Ñoquis de papa con tuco',
    'Albóndigas con tuco',
    'Sándwich de pollo',
    'Sándwich de milanesa',
    'Choripán',
    'Pizza de muzzarella',
    'Milanesa napolitana',
  ]
  const foods = ['Jamón cocido', 'Atún', 'Queso mozarella', 'Yogur natural', 'Pan']

  it('encuentra jamón sin tilde', () => {
    expect(matchesSearch('Empanada de jamón y queso', 'jamon')).toBe(true)
    expect(matchesSearch('Jamón cocido', 'jamon')).toBe(true)
  })

  it('encuentra ñoquis como noquis o ñoquis', () => {
    expect(matchesSearch('Ñoquis de papa con tuco', 'noquis')).toBe(true)
    expect(matchesSearch('Ñoquis de papa con tuco', 'ñoquis')).toBe(true)
  })

  it('encuentra albóndigas, sándwich, choripán y atún sin tildes', () => {
    expect(matchesSearch('Albóndigas con tuco', 'albondigas')).toBe(true)
    expect(matchesSearch('Sándwich de pollo', 'sandwich')).toBe(true)
    expect(matchesSearch('Sándwich de milanesa', 'sanguche')).toBe(true)
    expect(matchesSearch('Choripán', 'choripan')).toBe(true)
    expect(matchesSearch('Atún', 'atun')).toBe(true)
  })

  it('entiende sinónimos: muzza, milanga, napo', () => {
    expect(matchesSearch('Pizza de muzzarella', 'muzza')).toBe(true)
    expect(matchesSearch('Queso mozarella', 'muzza')).toBe(true)
    expect(matchesSearch('Queso mozarella', 'muzzarella')).toBe(true)
    expect(matchesSearch('Sándwich de milanesa', 'milanga')).toBe(true)
    expect(matchesSearch('Milanesa napolitana', 'napo')).toBe(true)
  })

  it('no mete «pan» dentro de «empanada»', () => {
    expect(termInHaystack(normalizeSearch('Empanada de carne'), 'pan')).toBe(false)
    expect(matchesSearch('Empanada de carne', 'pan')).toBe(false)
    expect(matchesSearch('Pan', 'pan lactal')).toBe(true)
  })

  it('filtra listas con filterByFoodSearch', () => {
    const hits = filterByFoodSearch(
      [...recipes, ...foods].map((name) => ({ name })),
      'jamon',
    ).map((row) => row.name)
    expect(hits).toEqual(expect.arrayContaining(['Empanada de jamón y queso', 'Jamón cocido']))
  })
})
