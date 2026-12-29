import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchOpenFoodFactsProduct, mapOffProduct, macrosFromOff, offRowMeta } from './openFoodFacts.ts'

describe('Open Food Facts mapping (R12–R14)', () => {
  it('arma porción del paquete y macros cada 100 g', () => {
    const product = mapOffProduct({
      code: '7790000000001',
      product_name: 'Milanesas de soja',
      brands: 'Marca Ejemplo, Otra',
      serving_quantity: 80,
      nutriments: {
        proteins_100g: 11.25,
        carbohydrates_100g: 20,
        fat_100g: 8,
        'energy-kcal_100g': 200,
      },
    })
    expect(product).toMatchObject({
      code: '7790000000001',
      name: 'Milanesas de soja',
      brand: 'Marca Ejemplo',
      portions: [{ label: 'Porción del paquete', grams: 80, suggested: true }],
      missing: [],
    })
    expect(macrosFromOff(product!, 80)).toEqual({
      proteinG: 9,
      carbsG: 16,
      fatG: 6,
      kcal: 154,
    })
    expect(offRowMeta(product!).detail).toContain('9 g de proteína')
  })

  it('marca faltantes y solo gramos', () => {
    const incomplete = mapOffProduct({
      code: '1',
      product_name: 'Sin datos',
      nutriments: { carbohydrates_100g: 40, 'energy-kcal_100g': 200 },
    })
    expect(incomplete?.missing).toEqual(['proteína', 'grasas'])
    expect(offRowMeta(incomplete!).detail).toBe('Le faltan datos')

    const gramsOnly = mapOffProduct({
      code: '2',
      product_name: 'Solo gramos',
      nutriments: { proteins_100g: 6, carbohydrates_100g: 10, fat_100g: 1 },
    })
    expect(offRowMeta(gramsOnly!).detail).toBe('Solo en gramos · 6 g cada 100 g')
  })
})

describe('fetchOpenFoodFactsProduct (issue #13)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('mapea HTTP 404 a no encontrado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Not Found', { status: 404 })),
    )
    await expect(fetchOpenFoodFactsProduct('7790000000010')).resolves.toEqual({
      ok: true,
      product: null,
    })
  })

  it('mapea status 0 a no encontrado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ status: 0, status_verbose: 'product not found' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    )
    await expect(fetchOpenFoodFactsProduct('7790000000010')).resolves.toEqual({
      ok: true,
      product: null,
    })
  })

  it('devuelve el producto cuando OFF responde ok', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              status: 1,
              product: {
                code: '7790895000997',
                product_name: 'Yogur ejemplo',
                brands: 'Marca',
                serving_quantity: 120,
                nutriments: {
                  proteins_100g: 4,
                  carbohydrates_100g: 6,
                  fat_100g: 3,
                  'energy-kcal_100g': 70,
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
      ),
    )
    const result = await fetchOpenFoodFactsProduct('7790895000997')
    expect(result).toMatchObject({
      ok: true,
      product: {
        code: '7790895000997',
        name: 'Yogur ejemplo',
        brand: 'Marca',
      },
    })
  })

  it('trata fallo de red como error (no como no encontrado)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    await expect(fetchOpenFoodFactsProduct('7790895000997')).resolves.toEqual({
      ok: false,
      error: 'network',
    })
  })

  it('trata HTTP 500 como error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('boom', { status: 500 })),
    )
    await expect(fetchOpenFoodFactsProduct('7790895000997')).resolves.toEqual({
      ok: false,
      error: 'http',
    })
  })
})
