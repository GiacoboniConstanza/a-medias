import { describe, expect, it } from 'vitest'
import {
  gs1CheckDigit,
  isValidGs1Barcode,
  parseBarcodeInput,
  sanitizeBarcodeInput,
} from './barcode.ts'

describe('barcode GS1 (issue #13 / D6)', () => {
  it('acepta EAN-13, EAN-8 y UPC-A con dígito verificador correcto', () => {
    expect(isValidGs1Barcode('7790895000997')).toBe(true) // EAN-13 AR
    expect(isValidGs1Barcode('4006381333931')).toBe(true)
    expect(isValidGs1Barcode('73513537')).toBe(true) // EAN-8
    expect(isValidGs1Barcode('036000291452')).toBe(true) // UPC-A
  })

  it('rechaza dígito verificador incorrecto y longitudes inválidas', () => {
    expect(isValidGs1Barcode('7790895000998')).toBe(false)
    expect(isValidGs1Barcode('73513538')).toBe(false)
    expect(isValidGs1Barcode('036000291453')).toBe(false)
    expect(isValidGs1Barcode('123456789')).toBe(false) // 9 dígitos
    expect(isValidGs1Barcode('12345678901')).toBe(false) // 11
    expect(isValidGs1Barcode('12345678901234')).toBe(false) // 14
    expect(isValidGs1Barcode('1234567')).toBe(false) // 7
  })

  it('calcula el dígito verificador GS1', () => {
    expect(gs1CheckDigit('779089500099')).toBe(7)
    expect(gs1CheckDigit('7351353')).toBe(7)
    expect(gs1CheckDigit('03600029145')).toBe(2)
  })

  it('limpia espacios y guiones al tipear', () => {
    expect(sanitizeBarcodeInput('779-0895 000997')).toBe('7790895000997')
    expect(sanitizeBarcodeInput('abc12')).toBe('12')
    expect(sanitizeBarcodeInput('123456789012345678')).toBe('12345678901234')
  })

  it('parseBarcodeInput distingue vacío, incompleto e inválido', () => {
    expect(parseBarcodeInput('')).toEqual({ ok: false, reason: 'empty' })
    expect(parseBarcodeInput('123')).toEqual({ ok: false, reason: 'incomplete' })
    expect(parseBarcodeInput('036000291453')).toEqual({ ok: false, reason: 'invalid' })
    expect(parseBarcodeInput('7790895000997')).toEqual({ ok: true, code: '7790895000997' })
  })
})
