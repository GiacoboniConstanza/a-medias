/** Validación GS1 de códigos EAN-8, UPC-A y EAN-13 (issue #13 / D6). */

const VALID_LENGTHS = new Set([8, 12, 13])

/** Deja solo dígitos (máx. 14) al tipear o pegar. */
export function sanitizeBarcodeInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 14)
}

/** Dígito verificador GS1 (módulo 10), posiciones desde la derecha. */
export function gs1CheckDigit(body: string): number {
  let sum = 0
  for (let i = 0; i < body.length; i += 1) {
    const digit = Number(body[body.length - 1 - i])
    sum += i % 2 === 0 ? digit * 3 : digit
  }
  return (10 - (sum % 10)) % 10
}

export function isValidGs1Barcode(code: string): boolean {
  if (!/^\d+$/.test(code) || !VALID_LENGTHS.has(code.length)) return false
  const body = code.slice(0, -1)
  const check = Number(code.at(-1))
  return gs1CheckDigit(body) === check
}

export type BarcodeParseResult =
  | { ok: true; code: string }
  | { ok: false; reason: 'empty' | 'incomplete' | 'invalid' }

/** Parsea un código tipeado: vacío, incompleto (<8), inválido o válido. */
export function parseBarcodeInput(raw: string): BarcodeParseResult {
  const code = sanitizeBarcodeInput(raw)
  if (!code) return { ok: false, reason: 'empty' }
  if (code.length < 8) return { ok: false, reason: 'incomplete' }
  if (!isValidGs1Barcode(code)) return { ok: false, reason: 'invalid' }
  return { ok: true, code }
}
