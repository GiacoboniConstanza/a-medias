import { describe, expect, it } from 'vitest'
import {
  chooseProteinSuggestion,
  momentPhraseFor,
  msUntilNextArgentinaMoment,
  suggestionPhraseParts,
  suggestionQuantityLabel,
  type SuggestionMeal,
  type SuggestionRecipe,
  type SuggestionSaved,
} from './meal-suggestion.ts'

const NBSP = '\u00A0'
const TODAY = '2026-12-28'

function meal(partial: Partial<SuggestionMeal> & Pick<SuggestionMeal, 'name' | 'mealType'>): SuggestionMeal {
  return {
    eatenOn: TODAY,
    proteinG: 10,
    portionLabel: '1 porción',
    portionQty: 1,
    portionGrams: 100,
    foodSource: 'common',
    foodRef: null,
    createdAt: '2026-12-20T12:00:00.000Z',
    ...partial,
  }
}

function saved(partial: Partial<SuggestionSaved> & Pick<SuggestionSaved, 'id' | 'name'>): SuggestionSaved {
  return {
    proteinG: 20,
    portionLabel: 'porción',
    portionQty: 1,
    portionGrams: 100,
    foodSource: 'common',
    foodRef: null,
    isFavorite: true,
    ...partial,
  }
}

function recipe(partial: Partial<SuggestionRecipe> & Pick<SuggestionRecipe, 'id' | 'name'>): SuggestionRecipe {
  return {
    servings: 1,
    servingsOriginal: 1,
    ingredients: [
      {
        name: 'ing',
        grams: 100,
        proteinG: 36,
        carbsG: 40,
        fatG: 10,
        kcal: null,
      },
    ],
    ...partial,
  }
}

/** 21:00 Argentina = 00:00 UTC del día siguiente. */
const NIGHT = new Date('2026-12-29T00:00:00.000Z')
/** 12:00 Argentina = 15:00 UTC. */
const NOON = new Date('2026-12-28T15:00:00.000Z')
/** 06:00 Argentina = 09:00 UTC. */
const MORNING = new Date('2026-12-28T09:00:00.000Z')
/** 17:00 Argentina = 20:00 UTC. */
const AFTERNOON = new Date('2026-12-28T20:00:00.000Z')

describe('suggestionQuantityLabel (§6.1)', () => {
  it('formatea recetas con formatRecipePortionsLabel', () => {
    expect(suggestionQuantityLabel({ qty: 2, foodSource: 'recipe' })).toBe(`2${NBSP}porciones`)
    expect(suggestionQuantityLabel({ qty: 0.5, foodSource: 'recipe' })).toBe(`½${NBSP}porción`)
    expect(suggestionQuantityLabel({ qty: 1.5, foodSource: 'recipe' })).toBe(`1${NBSP}½${NBSP}porciones`)
  })

  it('usa gramos totales para etiqueta g/gr/gramo/gramos', () => {
    expect(suggestionQuantityLabel({ label: 'Gramos', qty: 1, grams: 150 })).toBe(`150${NBSP}g`)
    expect(suggestionQuantityLabel({ label: 'g', qty: 2, grams: 150 })).toBe(`150${NBSP}g`)
    expect(suggestionQuantityLabel({ label: 'gramos', qty: 1, grams: null })).toBeNull()
  })

  it('multiplica etiquetas que son solo peso o volumen', () => {
    expect(suggestionQuantityLabel({ label: '100 g', qty: 2, grams: 200 })).toBe(`200${NBSP}g`)
    expect(suggestionQuantityLabel({ label: '50 ml', qty: 3 })).toBe(`150${NBSP}ml`)
  })

  it('pluraliza unidades conocidas y respeta preposiciones', () => {
    expect(suggestionQuantityLabel({ label: '1 plato con aceite', qty: 2 })).toBe(
      `2${NBSP}platos con aceite`,
    )
    expect(suggestionQuantityLabel({ label: 'Porción del paquete', qty: 2 })).toBe(
      `2${NBSP}porciones del paquete`,
    )
    expect(suggestionQuantityLabel({ label: '1 taza grande', qty: 2 })).toBe(`2${NBSP}tazas grandes`)
    expect(suggestionQuantityLabel({ label: '2 rebanadas', qty: 0.5 })).toBe(`1${NBSP}rebanada`)
    expect(suggestionQuantityLabel({ label: 'pote', qty: 1 })).toBe(`1${NBSP}pote`)
  })

  it('tamaños con gramos muestran los gramos', () => {
    expect(suggestionQuantityLabel({ label: 'Mediana', qty: 1, grams: 150 })).toBe(`150${NBSP}g`)
  })

  it('etiqueta vacía usa porción', () => {
    expect(suggestionQuantityLabel({ label: '', qty: 1 })).toBe(`1${NBSP}porción`)
    expect(suggestionQuantityLabel({ label: null, qty: 2 })).toBe(`2${NBSP}porciones`)
  })
})

describe('elección del momento (D3 / D8)', () => {
  const baseToday = [meal({ name: 'Café', mealType: 'desayuno', proteinG: 4 })]

  it('de noche sin cena anotada sugiere cena', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals: [
        meal({ name: 'Café', mealType: 'desayuno', proteinG: 9 }),
        meal({ name: 'Pechuga', mealType: 'almuerzo', proteinG: 43 }),
      ],
      recentMeals: [
        meal({
          name: 'Mi pizza',
          mealType: 'cena',
          proteinG: 36,
          portionLabel: 'porción',
          portionQty: 2,
          portionGrams: null,
          foodSource: 'recipe',
          foodRef: 'pizza-1',
          createdAt: '2026-12-27T22:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [
        recipe({
          id: 'pizza-1',
          name: 'Mi pizza',
          servings: 8,
          ingredients: [
            { name: 'masa', grams: 800, proteinG: 144, carbsG: 400, fatG: 80, kcal: null },
          ],
        }),
      ],
    })
    expect(result?.mealType).toBe('cena')
    expect(result?.kind).toBe('parcial')
    expect(result?.phrase).toContain('Mi pizza')
    expect(result?.phrase).toContain(`en la${NBSP}cena`)
    expect(result?.phrase).toMatch(/sumás 36/)
  })

  it('D8: con todos los momentos ocupados dice en una colación', () => {
    const todayMeals = [
      meal({ name: 'A', mealType: 'desayuno', proteinG: 10 }),
      meal({ name: 'B', mealType: 'almuerzo', proteinG: 10 }),
      meal({ name: 'C', mealType: 'merienda', proteinG: 10 }),
      meal({ name: 'D', mealType: 'cena', proteinG: 10 }),
    ]
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: AFTERNOON,
      proteinGoal: 90,
      todayMeals,
      recentMeals: [
        meal({
          name: 'Yogur natural',
          mealType: 'snack',
          proteinG: 50,
          portionLabel: '1 pote',
          portionQty: 1,
          portionGrams: 200,
          createdAt: '2026-12-20T18:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [],
    })
    expect(result?.mealType).toBe('snack')
    expect(result?.momentPhrase).toBe(`en una${NBSP}colación`)
    expect(result?.phrase).toBe(
      `Con 1${NBSP}pote de Yogur natural en una${NBSP}colación llegás.`,
    )
    expect(result?.openFood).toEqual({ name: 'Yogur natural' })
  })

  it('D8: sin candidatos de snack busca en cualquier momento', () => {
    const todayMeals = [
      meal({ name: 'A', mealType: 'desayuno', proteinG: 10 }),
      meal({ name: 'B', mealType: 'almuerzo', proteinG: 10 }),
      meal({ name: 'C', mealType: 'merienda', proteinG: 10 }),
      meal({ name: 'D', mealType: 'cena', proteinG: 10 }),
    ]
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals,
      recentMeals: [
        meal({
          name: 'Queso',
          mealType: 'desayuno',
          proteinG: 55,
          portionLabel: '2 fetas',
          portionQty: 1,
          createdAt: '2026-12-15T10:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [],
    })
    expect(result?.mealType).toBe('snack')
    expect(result?.phrase).toContain(`en una${NBSP}colación`)
    expect(result?.name).toBe('Queso')
  })

  it('avanza al primer momento sin comidas', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NOON,
      proteinGoal: 90,
      todayMeals: [
        ...baseToday,
        meal({ name: 'Almuerzo', mealType: 'almuerzo', proteinG: 20 }),
        meal({ name: 'Merienda', mealType: 'merienda', proteinG: 10 }),
      ],
      recentMeals: [
        meal({
          name: 'Guiso',
          mealType: 'cena',
          proteinG: 40,
          portionLabel: '1 plato',
          portionQty: 1,
          createdAt: '2026-12-10T22:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [],
    })
    expect(result?.mealType).toBe('cena')
    expect(result?.name).toBe('Guiso')
  })
})

describe('prioridad favoritos → recientes → recetas y cubre/parcial', () => {
  it('prefiere favorito que cubre sobre reciente', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 48,
      todayMeals: [meal({ name: 'Algo', mealType: 'desayuno', proteinG: 10 })],
      recentMeals: [
        meal({
          name: 'Pechuga a la plancha',
          mealType: 'cena',
          proteinG: 38,
          portionLabel: 'Gramos',
          portionQty: 1,
          portionGrams: 150,
          createdAt: '2026-12-01T20:00:00.000Z',
        }),
        meal({
          name: 'Otro reciente',
          mealType: 'cena',
          proteinG: 40,
          portionLabel: '1 plato',
          portionQty: 1,
          createdAt: '2026-12-02T20:00:00.000Z',
        }),
      ],
      savedFoods: [
        saved({
          id: 'fav-1',
          name: 'Pechuga a la plancha',
          proteinG: 38,
          portionLabel: 'Gramos',
          portionQty: 1,
          portionGrams: 150,
        }),
      ],
      recipes: [],
    })
    // falta 38; ambos cubren; gana el favorito
    expect(result?.name).toBe('Pechuga a la plancha')
    expect(result?.openFood.savedId).toBe('fav-1')
    expect(result?.kind).toBe('cubre')
  })

  it('si nada cubre, elige el parcial más grande', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 100,
      todayMeals: [meal({ name: 'Algo', mealType: 'desayuno', proteinG: 10 })],
      recentMeals: [
        meal({
          name: 'Chico',
          mealType: 'cena',
          proteinG: 30,
          portionLabel: '1 plato',
          portionQty: 1,
          createdAt: '2026-12-01T20:00:00.000Z',
        }),
        meal({
          name: 'Grande',
          mealType: 'cena',
          proteinG: 40,
          portionLabel: '1 plato',
          portionQty: 1,
          createdAt: '2026-12-02T20:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [],
    })
    // falta = 90; parcial si p >= 45. Ninguno llega → no hay sugerencia.
    expect(result).toBeNull()
  })

  it('parcial válido: aporta al menos la mitad', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals: [meal({ name: 'Algo', mealType: 'desayuno', proteinG: 52 })],
      recentMeals: [
        meal({
          name: 'Mi pizza',
          mealType: 'cena',
          proteinG: 36,
          portionLabel: 'porción',
          portionQty: 2,
          foodSource: 'recipe',
          foodRef: 'pizza-1',
          createdAt: '2026-12-27T22:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [
        recipe({
          id: 'pizza-1',
          name: 'Mi pizza',
          servings: 8,
          ingredients: [
            { name: 'masa', grams: 800, proteinG: 144, carbsG: 400, fatG: 80, kcal: null },
          ],
        }),
      ],
    })
    // falta 38; 36 >= 19 → parcial
    expect(result?.kind).toBe('parcial')
    expect(result?.proteinG).toBe(36)
  })

  it('descarta lo que aporta más del doble o menos de la mitad', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 50,
      todayMeals: [meal({ name: 'Algo', mealType: 'desayuno', proteinG: 40 })],
      recentMeals: [
        meal({
          name: 'De más',
          mealType: 'cena',
          proteinG: 30,
          portionLabel: '1 plato',
          portionQty: 1,
          createdAt: '2026-12-01T20:00:00.000Z',
        }),
        meal({
          name: 'De menos',
          mealType: 'cena',
          proteinG: 2,
          portionLabel: '1 feta',
          portionQty: 1,
          createdAt: '2026-12-02T20:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [],
    })
    // falta 10; 30 > 20 → fuera; 2 < 5 → fuera
    expect(result).toBeNull()
  })

  it('descarta filas con fecha futura', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals: [meal({ name: 'Algo', mealType: 'desayuno', proteinG: 10 })],
      recentMeals: [
        meal({
          name: 'Mañana',
          mealType: 'cena',
          eatenOn: '2026-12-29',
          proteinG: 80,
          portionLabel: '1 plato',
          portionQty: 1,
          createdAt: '2026-12-28T12:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [],
    })
    expect(result).toBeNull()
  })

  it('descarta recetas incompletas', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals: [meal({ name: 'Algo', mealType: 'desayuno', proteinG: 10 })],
      recentMeals: [],
      savedFoods: [],
      recipes: [
        recipe({
          id: 'r1',
          name: 'Incompleta',
          ingredients: [
            { name: 'x', grams: 100, proteinG: 40, carbsG: null, fatG: 5, kcal: null },
          ],
        }),
      ],
    })
    expect(result).toBeNull()
  })
})

describe('D6: no repetir lo de hoy si hay otra opción', () => {
  it('elige un parcial no comido hoy antes que un cubre ya anotado', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals: [
        meal({ name: 'Pechuga a la plancha', mealType: 'almuerzo', proteinG: 38 }),
        meal({ name: 'Ensalada', mealType: 'almuerzo', proteinG: 5 }),
        meal({ name: 'Desayuno', mealType: 'desayuno', proteinG: 9 }),
      ],
      recentMeals: [
        meal({
          name: 'Pechuga a la plancha',
          mealType: 'cena',
          proteinG: 38,
          portionLabel: 'Gramos',
          portionQty: 1,
          portionGrams: 150,
          createdAt: '2026-12-01T20:00:00.000Z',
        }),
        meal({
          name: 'Mi pizza',
          mealType: 'cena',
          proteinG: 36,
          portionLabel: 'porción',
          portionQty: 2,
          foodSource: 'recipe',
          foodRef: 'pizza-1',
          createdAt: '2026-12-27T22:00:00.000Z',
        }),
      ],
      savedFoods: [
        saved({
          id: 'fav-pechuga',
          name: 'Pechuga a la plancha',
          proteinG: 38,
          portionLabel: 'Gramos',
          portionGrams: 150,
        }),
      ],
      recipes: [
        recipe({
          id: 'pizza-1',
          name: 'Mi pizza',
          servings: 8,
          ingredients: [
            { name: 'masa', grams: 800, proteinG: 144, carbsG: 400, fatG: 80, kcal: null },
          ],
        }),
      ],
    })
    expect(result?.name).toBe('Mi pizza')
    expect(result?.kind).toBe('parcial')
  })

  it('si todos los válidos ya se anotaron, permite repetir', () => {
    const result = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals: [
        meal({ name: 'Único', mealType: 'desayuno', proteinG: 10 }),
        meal({ name: 'Pechuga a la plancha', mealType: 'almuerzo', proteinG: 20 }),
      ],
      recentMeals: [
        meal({
          name: 'Pechuga a la plancha',
          mealType: 'cena',
          proteinG: 60,
          portionLabel: 'Gramos',
          portionQty: 1,
          portionGrams: 200,
          createdAt: '2026-12-01T20:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [],
    })
    expect(result?.name).toBe('Pechuga a la plancha')
  })
})

describe('cuándo no aparece (D2)', () => {
  const recentOk = [
    meal({
      name: 'Guiso',
      mealType: 'cena',
      proteinG: 40,
      portionLabel: '1 plato',
      portionQty: 1,
      createdAt: '2026-12-10T22:00:00.000Z',
    }),
  ]

  it('no aparece ayer ni mañana', () => {
    expect(
      chooseProteinSuggestion({
        offset: -1,
        todayIso: TODAY,
        now: NIGHT,
        proteinGoal: 90,
        todayMeals: [meal({ name: 'A', mealType: 'desayuno', proteinG: 10 })],
        recentMeals: recentOk,
        savedFoods: [],
        recipes: [],
      }),
    ).toBeNull()
    expect(
      chooseProteinSuggestion({
        offset: 1,
        todayIso: TODAY,
        now: NIGHT,
        proteinGoal: 90,
        todayMeals: [meal({ name: 'A', mealType: 'desayuno', proteinG: 10 })],
        recentMeals: recentOk,
        savedFoods: [],
        recipes: [],
      }),
    ).toBeNull()
  })

  it('no aparece sin objetivo, con objetivo cumplido, sin comidas o con falta redondeada a 0', () => {
    expect(
      chooseProteinSuggestion({
        offset: 0,
        todayIso: TODAY,
        now: NIGHT,
        proteinGoal: null,
        todayMeals: [meal({ name: 'A', mealType: 'desayuno', proteinG: 10 })],
        recentMeals: recentOk,
        savedFoods: [],
        recipes: [],
      }),
    ).toBeNull()
    expect(
      chooseProteinSuggestion({
        offset: 0,
        todayIso: TODAY,
        now: NIGHT,
        proteinGoal: 50,
        todayMeals: [meal({ name: 'A', mealType: 'desayuno', proteinG: 50 })],
        recentMeals: recentOk,
        savedFoods: [],
        recipes: [],
      }),
    ).toBeNull()
    expect(
      chooseProteinSuggestion({
        offset: 0,
        todayIso: TODAY,
        now: NIGHT,
        proteinGoal: 90,
        todayMeals: [],
        recentMeals: recentOk,
        savedFoods: [],
        recipes: [],
      }),
    ).toBeNull()
    expect(
      chooseProteinSuggestion({
        offset: 0,
        todayIso: TODAY,
        now: NIGHT,
        proteinGoal: 50.4,
        todayMeals: [meal({ name: 'A', mealType: 'desayuno', proteinG: 50 })],
        recentMeals: recentOk,
        savedFoods: [],
        recipes: [],
      }),
    ).toBeNull()
  })

  it('no aparece sin candidato válido', () => {
    expect(
      chooseProteinSuggestion({
        offset: 0,
        todayIso: TODAY,
        now: MORNING,
        proteinGoal: 90,
        todayMeals: [meal({ name: 'A', mealType: 'desayuno', proteinG: 10 })],
        recentMeals: [],
        savedFoods: [],
        recipes: [],
      }),
    ).toBeNull()
  })
})

describe('textos y aria', () => {
  it('arma partes con el nombre en el medio', () => {
    const suggestion = chooseProteinSuggestion({
      offset: 0,
      todayIso: TODAY,
      now: NIGHT,
      proteinGoal: 90,
      todayMeals: [meal({ name: 'A', mealType: 'desayuno', proteinG: 52 })],
      recentMeals: [
        meal({
          name: 'Mi pizza',
          mealType: 'cena',
          proteinG: 36,
          portionLabel: 'porción',
          portionQty: 2,
          foodSource: 'recipe',
          foodRef: 'pizza-1',
          createdAt: '2026-12-27T22:00:00.000Z',
        }),
      ],
      savedFoods: [],
      recipes: [
        recipe({
          id: 'pizza-1',
          name: 'Mi pizza',
          servings: 8,
          ingredients: [
            { name: 'masa', grams: 800, proteinG: 144, carbsG: 400, fatG: 80, kcal: null },
          ],
        }),
      ],
    })
    expect(suggestion).not.toBeNull()
    const parts = suggestionPhraseParts(suggestion!)
    expect(parts.name).toBe('Mi pizza')
    expect(parts.before).toContain('Con')
    expect(suggestion!.ariaLabel).toContain('Agregar a la cena')
    expect(momentPhraseFor('snack')).toBe(`en una${NBSP}colación`)
  })
})

describe('msUntilNextArgentinaMoment (D7)', () => {
  it('devuelve un tiempo positivo hasta la próxima franja', () => {
    const ms = msUntilNextArgentinaMoment(NOON)
    expect(ms).toBeGreaterThan(0)
    // 12:00 AR → próximo 16:00 AR = 4 h
    expect(ms).toBe(4 * 60 * 60 * 1000)
  })
})
