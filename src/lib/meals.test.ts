import { describe, expect, it } from 'vitest'
import {
  argentinaISO,
  buildCopiedDayFields,
  buildCopiedMealFields,
  buildWeekDayBars,
  closedLoggedIsos,
  compositionPhrase,
  compositionShares,
  copyDayButtonLabel,
  copyDayToastMessage,
  copyMealButtonLabel,
  copyMealToastMessage,
  dayCaloriesLabel,
  dayTotals,
  defaultCopyDayChip,
  foodRowSubtitle,
  formatAmount,
  formatPortionGrams,
  formatWeekRangeLabel,
  fruitScale,
  groupRecentsByMoment,
  hasCompositionData,
  kcalFromGrams,
  mealNamesForType,
  mealTypeForContext,
  portionDisplay,
  proteinPercent,
  recentFromMeals,
  resolveCopyDayIso,
  resolvedKcal,
  roundMacro,
  scaleByQuantity,
  scalePer100,
  shiftArgentinaISO,
  sortFavoritesByMoment,
  stepQuantity,
  topRepeatedMeals,
  weekBarHeightPx,
  weekChartMaxScale,
  weekGoalBand,
  weekGoalBandLabel,
  weekGoalLinePx,
  weekProteinAverage,
  weekSecondaryTotals,
  weekWindow,
  weekWindowTitle,
} from './meals.ts'

describe('totales del día (R16)', () => {
  it('suma proteína de todos; barra y calorías solo de los completos', () => {
    expect(
      dayTotals([
        { proteinG: 18, carbsG: 30, fatG: 8, kcal: 380 },
        { proteinG: 38, carbsG: 40, fatG: null, kcal: null },
        { proteinG: 6, carbsG: null, fatG: 10, kcal: null },
      ]),
    ).toEqual({
      protein: 62,
      carbs: 30,
      fat: 8,
      kcal: 380,
      incompleteCount: 2,
      incompleteProtein: 44,
    })
  })

  it('los ejemplos del día cierran en 52 g y 1.097 calorías', () => {
    const today = [
      { proteinG: 4, carbsG: 6, fatG: 4, kcal: 76 },
      { proteinG: 5, carbsG: 33, fatG: 1, kcal: 161 },
      { proteinG: 1, carbsG: 1, fatG: 4, kcal: 44 },
      { proteinG: 30, carbsG: 15, fatG: 10, kcal: 270 },
      { proteinG: 4, carbsG: 35, fatG: 4, kcal: 192 },
      { proteinG: 2, carbsG: 5, fatG: 5, kcal: 73 },
      { proteinG: 5, carbsG: 26, fatG: 5, kcal: 169 },
      { proteinG: 1, carbsG: 27, fatG: 0, kcal: 112 },
    ]
    const totals = dayTotals(today)
    expect(totals.protein).toBe(52)
    expect(totals.kcal).toBe(1097)
    expect(compositionPhrase(compositionShares(today))).toBe('Más de la mitad, hidratos.')
  })
})

describe('cálculo de kcal (4-4-9)', () => {
  it('usa 4P + 4C + 9G cuando está completo y kcal vacío', () => {
    expect(resolvedKcal({ proteinG: 10, carbsG: 20, fatG: 5, kcal: null })).toBe(4 * 10 + 4 * 20 + 9 * 5)
    expect(kcalFromGrams(10, 20, 5)).toBe(165)
  })

  it('no inventa calorías si faltan hidratos o grasas (R16)', () => {
    expect(resolvedKcal({ proteinG: 10, carbsG: null, fatG: 5, kcal: null })).toBeNull()
    expect(resolvedKcal({ proteinG: 35, carbsG: null, fatG: null, kcal: 520 })).toBeNull()
    expect(hasCompositionData({ proteinG: 35, carbsG: null, fatG: null, kcal: 520 })).toBe(false)
  })

  it('respeta las kcal cargadas cuando está completo', () => {
    expect(resolvedKcal({ proteinG: 10, carbsG: 20, fatG: 5, kcal: 100 })).toBe(100)
  })
})

describe('frase y barra de composición (R19)', () => {
  it('reparte porcentajes por calorías y corrige el redondeo a 100', () => {
    const shares = compositionShares([
      { proteinG: 52, carbsG: 148, fatG: 33, kcal: 1097 },
    ])
    expect(shares).toMatchObject({
      proteinPct: 19,
      carbsPct: 54,
      fatPct: 27,
      dominant: 'hidratos',
    })
    expect(shares!.proteinPct + shares!.carbsPct + shares!.fatPct).toBe(100)
    expect(compositionPhrase(shares)).toBe('Más de la mitad, hidratos.')
  })

  it('elige la frase según el umbral', () => {
    expect(
      compositionPhrase(
        compositionShares([{ proteinG: 10, carbsG: 80, fatG: 0, kcal: null }]),
      ),
    ).toBe('Casi todo hidratos.')
    expect(
      compositionPhrase(
        compositionShares([{ proteinG: 30, carbsG: 15, fatG: 10, kcal: null }]),
      ),
    ).toBe('Bastante parejo, con más proteína.')
  })
})

describe('porciones y redondeo (R7, R22, R27)', () => {
  it('escala cada 100 g y redondea al anotar', () => {
    expect(scalePer100({ protein: 20, carbs: 10, fat: 6.7 }, 150)).toEqual({
      proteinG: 30,
      carbsG: 15,
      fatG: 10,
      kcal: 270,
    })
    expect(roundMacro(0.4)).toBe(0)
    expect(roundMacro(0.6)).toBe(1)
    expect(formatAmount(52.6)).toBe('53')
  })

  it('multiplica la porción base por la cantidad', () => {
    expect(scaleByQuantity({ proteinG: 30, carbsG: 15, fatG: 10, kcal: 270 }, 0.5)).toEqual({
      proteinG: 15,
      carbsG: 8,
      fatG: 5,
      kcal: 137,
    })
    expect(stepQuantity(1, 0.5, 'portion')).toBe(1.5)
    expect(stepQuantity(100, 10, 'grams')).toBe(110)
  })
})

describe('porciones caseras (etiqueta y gramos)', () => {
  it('no antepone «1 » si la etiqueta ya empieza con dígito o ½', () => {
    expect(portionDisplay({ label: '1 huevo', grams: 50 })).toBe('1 huevo (50 g)')
    expect(portionDisplay({ label: '100 g', grams: 100 })).toBe('100 g (100 g)')
    expect(portionDisplay({ label: 'porción', grams: 80 })).toBe('1 porción (80 g)')
  })

  it('muestra gramos con hasta 1 decimal cuando no son enteros', () => {
    expect(formatPortionGrams(4.6)).toBe('4,6')
    expect(formatPortionGrams(2.7)).toBe('2,7')
    expect(formatPortionGrams(50)).toBe('50')
    expect(portionDisplay({ label: '1 galletita', grams: 4.6 })).toBe('1 galletita (4,6 g)')
    expect(portionDisplay({ label: '1 aceituna', grams: 2.7 })).toBe('1 aceituna (2,7 g)')
  })

  it('aplica cantidades 1, 2 y ½ sin pluralizar ni duplicar el número', () => {
    expect(portionDisplay({ label: '1 huevo', qty: 1, grams: 50 })).toBe('1 huevo (50 g)')
    expect(portionDisplay({ label: '1 huevo', qty: 2, grams: 100 })).toBe('2 huevo (100 g)')
    expect(portionDisplay({ label: '1 taza', qty: 0.5, grams: 70 })).toBe('½ taza (70 g)')
    expect(portionDisplay({ label: '100 g', qty: 1, grams: 100 })).toBe('100 g (100 g)')
    expect(
      foodRowSubtitle({
        label: '1 huevo',
        qty: 1,
        grams: 50,
        proteinG: 6,
      }),
    ).toBe('1 huevo (50 g) · 6 g de proteína')
    expect(
      foodRowSubtitle({
        label: '1 galletita',
        qty: 2,
        grams: 9.2,
        proteinG: 1,
      }),
    ).toBe('2 galletita (9,2 g) · 1 g de proteína')
  })
})

describe('recientes y comida por hora (R2, R9)', () => {
  it('deduplica por nombre y deja los 20 más recientes', () => {
    const rows = [
      recent('Banana', '2026-11-12T18:00:00Z'),
      recent('Café', '2026-11-12T17:00:00Z'),
      recent('banana', '2026-11-11T10:00:00Z'),
      recent('Arroz', '2026-11-10T10:00:00Z'),
    ]
    expect(recentFromMeals(rows).map((row) => row.name)).toEqual(['Banana', 'Café', 'Arroz'])
  })

  it('elige almuerzo fuera de hoy y según la hora en hoy', () => {
    expect(mealTypeForContext('2026-11-11', new Date('2026-11-12T16:00:00.000Z'))).toBe('almuerzo')
    // 13:40 Argentina = 16:40 UTC en noviembre (UTC-3)
    expect(mealTypeForContext('2026-11-12', new Date('2026-11-12T16:40:00.000Z'))).toBe('almuerzo')
    expect(mealTypeForContext('2026-11-12', new Date('2026-11-12T12:00:00.000Z'))).toBe('desayuno')
  })
})

describe('porcentaje de proteína para la fruta', () => {
  it('62 de 100 es 62% y la fruta queda entre el brote y el fruto maduro', () => {
    expect(proteinPercent(62, 100)).toBe(62)
    expect(fruitScale(62)).toBeGreaterThan(fruitScale(0))
    expect(fruitScale(62)).toBeLessThan(fruitScale(100))
  })

  it('sin objetivo no hay porcentaje, y pasar la meta no agranda más el fruto', () => {
    expect(proteinPercent(40, null)).toBeNull()
    expect(proteinPercent(0, 100)).toBe(0)
    expect(fruitScale(140)).toBe(fruitScale(100))
  })

  it('el día de la comida es el de Argentina, no el UTC', () => {
    expect(argentinaISO(new Date('2026-10-28T02:30:00.000Z'))).toBe('2026-10-27')
    expect(argentinaISO(new Date('2026-10-28T03:30:00.000Z'))).toBe('2026-10-28')
    expect(shiftArgentinaISO('2026-10-28', -1)).toBe('2026-10-27')
    expect(shiftArgentinaISO('2026-10-28', 1)).toBe('2026-10-29')
  })

  it('etiqueta de calorías del día (R20)', () => {
    expect(dayCaloriesLabel(1097, 0, 0)).toBe('1.097 calorías hoy.')
    expect(dayCaloriesLabel(548, -1, 2)).toBe('548 calorías ayer, sin lo cargado a mano.')
    expect(dayCaloriesLabel(0, 0, 0)).toBe('0 calorías hoy.')
  })
})

function recent(name: string, createdAt: string) {
  return {
    name,
    proteinG: 1,
    carbsG: 1,
    fatG: 0,
    kcal: 20,
    portionLabel: '1',
    portionQty: 1,
    portionGrams: 100,
    foodSource: 'common' as const,
    foodRef: null,
    brand: null,
    createdAt,
  }
}

describe('copiar comidas: destino y textos (D3, D4)', () => {
  it('preselecciona Mañana si estás en Hoy, y Hoy si estás en otro día', () => {
    expect(defaultCopyDayChip('2026-12-28', '2026-12-28')).toBe('manana')
    expect(defaultCopyDayChip('2026-12-27', '2026-12-28')).toBe('hoy')
    expect(resolveCopyDayIso('hoy', '2026-12-28')).toBe('2026-12-28')
    expect(resolveCopyDayIso('manana', '2026-12-28')).toBe('2026-12-29')
    expect(resolveCopyDayIso('otro', '2026-12-28', '2026-12-30')).toBe('2026-12-30')
  })

  it('arma etiquetas de botón y toast con el conteo', () => {
    expect(copyMealButtonLabel('2026-12-28', '2026-12-28')).toBe('Copiar a hoy')
    expect(copyMealButtonLabel('2026-12-29', '2026-12-28')).toBe('Copiar a mañana')
    expect(copyMealButtonLabel('2026-12-30', '2026-12-28')).toBe('Copiar al 30 de diciembre')
    expect(copyDayButtonLabel(5, '2026-12-28', '2026-12-28')).toBe('Copiar 5 comidas a hoy')
    expect(copyMealToastMessage('Budín de avena', '2026-12-28', '2026-12-28')).toBe(
      'Copiaste Budín de avena a hoy.',
    )
    expect(copyDayToastMessage(5, '2026-12-28', '2026-12-28')).toBe('Copiaste 5 comidas a hoy.')
    expect(copyDayToastMessage(1, '2026-12-29', '2026-12-28')).toBe('Copiaste 1 comida a mañana.')
  })
})

describe('copiar comidas: filas independientes (RC15)', () => {
  it('copia los valores guardados sin recalcular y permite otro momento', () => {
    const source = {
      name: 'Budín de avena',
      proteinG: 4,
      carbsG: 28,
      fatG: 4,
      kcal: 160,
      portionLabel: 'porción',
      portionQty: 1,
      portionGrams: null,
      foodSource: 'recipe' as const,
      foodRef: 'aaaa1111-aaaa-4111-8aaa-aaaaaaaaaaaa',
      brand: null,
      mealType: 'desayuno' as const,
    }
    expect(buildCopiedMealFields(source, '2026-12-28', 'merienda')).toEqual({
      ...source,
      mealType: 'merienda',
      eatenOn: '2026-12-28',
    })
    expect(buildCopiedDayFields([source], '2026-12-29')).toEqual([
      { ...source, eatenOn: '2026-12-29' },
    ])
  })
})

describe('favoritos y recientes por momento (D8, D9)', () => {
  it('ordena favoritos: del momento actual primero, luego alfabético', () => {
    const favorites = [{ name: 'Yogur' }, { name: 'Café' }, { name: 'Arroz' }, { name: 'Pechuga' }]
    const moment = new Set(['café', 'pechuga'])
    expect(sortFavoritesByMoment(favorites, moment).map((row) => row.name)).toEqual([
      'Café',
      'Pechuga',
      'Arroz',
      'Yogur',
    ])
  })

  it('agrupa «Para tu momento» por frecuencia y deja el resto en otros', () => {
    const rows = [
      recentAt('Ensalada', 'almuerzo', '2026-12-28T14:00:00Z'),
      recentAt('Ensalada', 'almuerzo', '2026-12-27T14:00:00Z'),
      recentAt('Arroz', 'almuerzo', '2026-12-28T13:00:00Z'),
      recentAt('Café', 'desayuno', '2026-12-28T10:00:00Z'),
      recentAt('Yogur', 'merienda', '2026-12-28T17:00:00Z'),
      recentAt('Pechuga', 'almuerzo', '2026-12-26T13:00:00Z'),
    ]
    const groups = groupRecentsByMoment(rows, 'almuerzo', new Set(['pechuga']))
    expect(groups.forMoment.map((row) => row.name)).toEqual(['Ensalada', 'Arroz'])
    expect(groups.others.map((row) => row.name)).toEqual(['Yogur', 'Café'])
    expect(mealNamesForType(rows, 'almuerzo').has('ensalada')).toBe(true)
  })
})

function recentAt(
  name: string,
  mealType: 'desayuno' | 'almuerzo' | 'merienda' | 'cena' | 'snack',
  createdAt: string,
) {
  return { ...recent(name, createdAt), mealType }
}

function weekMeal(
  eatenOn: string,
  proteinG: number,
  extras: Partial<{
    carbsG: number | null
    fatG: number | null
    kcal: number | null
    name: string
    foodSource: 'common' | 'recipe' | 'manual' | null
    createdAt: string
  }> = {},
) {
  return {
    eatenOn,
    proteinG,
    carbsG: extras.carbsG === undefined ? 10 : extras.carbsG,
    fatG: extras.fatG === undefined ? 2 : extras.fatG,
    kcal: extras.kcal === undefined ? 4 * proteinG + 40 + 18 : extras.kcal,
    name: extras.name ?? 'Comida',
    foodSource: extras.foodSource ?? 'common',
    createdAt: extras.createdAt ?? `${eatenOn}T12:00:00Z`,
  }
}

describe('resumen semanal: ventana y promedio (D2, D3, D9)', () => {
  it('abre en los últimos 7 días y retrocede de a 7', () => {
    expect(weekWindow('2026-12-29', 0)).toEqual({ fromISO: '2026-12-23', toISO: '2026-12-29' })
    expect(weekWindow('2026-12-29', -1)).toEqual({ fromISO: '2026-12-16', toISO: '2026-12-22' })
    expect(weekWindowTitle(0)).toBe('Últimos 7 días')
    expect(weekWindowTitle(-1)).toBe('Semana anterior')
    expect(weekWindowTitle(-3)).toBe('Hace 3 semanas')
    expect(formatWeekRangeLabel('2026-12-23', '2026-12-29')).toBe('23 al 29 de diciembre')
  })

  it('promedia solo días cerrados anotados y excluye vacíos y hoy', () => {
    const today = '2026-12-29'
    const meals = [
      weekMeal('2026-12-23', 96),
      weekMeal('2026-12-24', 84),
      weekMeal('2026-12-26', 92),
      weekMeal('2026-12-27', 52),
      weekMeal('2026-12-28', 106),
      weekMeal('2026-12-29', 48),
    ]
    const bars = buildWeekDayBars(meals, '2026-12-23', '2026-12-29', today, 90)
    expect(bars.find((d) => d.iso === '2026-12-25')?.status).toBe('empty')
    expect(bars.find((d) => d.iso === '2026-12-29')?.status).toBe('current')
    const avg = weekProteinAverage(bars, today)
    expect(avg).toEqual({ grams: 86, mode: 'average', closedLoggedCount: 5 })
  })

  it('si solo hoy tiene comidas, muestra el total de hoy en curso', () => {
    const today = '2026-12-29'
    const bars = buildWeekDayBars(
      [weekMeal(today, 48)],
      '2026-12-23',
      '2026-12-29',
      today,
      90,
    )
    expect(weekProteinAverage(bars, today)).toEqual({
      grams: 48,
      mode: 'todayOnly',
      closedLoggedCount: 0,
    })
  })
})

describe('resumen semanal: días en objetivo (D4, D9)', () => {
  it('cumple con >= sin redondear; hoy debajo no cuenta como por debajo', () => {
    const today = '2026-12-29'
    const meals = [
      weekMeal('2026-12-23', 90),
      weekMeal('2026-12-24', 89.6),
      weekMeal('2026-12-26', 100),
      weekMeal(today, 48),
    ]
    const bars = buildWeekDayBars(meals, '2026-12-23', '2026-12-29', today, 90)
    expect(bars.find((d) => d.iso === '2026-12-23')?.status).toBe('ok')
    expect(bars.find((d) => d.iso === '2026-12-24')?.status).toBe('low')
    expect(bars.find((d) => d.iso === today)?.status).toBe('current')
    const band = weekGoalBand(bars, today, 90)
    expect(band).toEqual({ onGoal: 2, evaluated: 3, unloggedClosed: 3 })
    expect(weekGoalBandLabel(band!)).toBe('2 de 3 días en objetivo')
  })

  it('si hoy ya llegó al objetivo, suma al numerador y al denominador', () => {
    const today = '2026-12-29'
    const bars = buildWeekDayBars(
      [weekMeal('2026-12-28', 80), weekMeal(today, 90)],
      '2026-12-23',
      '2026-12-29',
      today,
      90,
    )
    expect(bars.find((d) => d.iso === today)?.status).toBe('ok')
    expect(weekGoalBand(bars, today, 90)).toEqual({ onGoal: 1, evaluated: 2, unloggedClosed: 5 })
    expect(weekGoalBandLabel({ onGoal: 1, evaluated: 1, unloggedClosed: 5 })).toBe(
      '1 de 1 día en objetivo',
    )
  })

  it('escala del gráfico coincide con la fórmula de la spec', () => {
    expect(weekChartMaxScale(90, 106)).toBe(106)
    expect(weekGoalLinePx(90, 106)).toBe(95)
    expect(weekBarHeightPx(96, 106)).toBe(101)
    expect(weekBarHeightPx(48, 106)).toBe(51)
  })
})

describe('resumen semanal: comidas más repetidas (D5)', () => {
  it('pide mínimo 2, topea en 5 y desempata por proteína total', () => {
    const meals = [
      weekMeal('2026-12-23', 5, { name: 'Ensalada mixta con oliva', createdAt: '2026-12-23T12:00:00Z' }),
      weekMeal('2026-12-24', 5, { name: 'Ensalada mixta con oliva', createdAt: '2026-12-24T12:00:00Z' }),
      weekMeal('2026-12-26', 5, { name: 'Ensalada mixta con oliva', createdAt: '2026-12-26T12:00:00Z' }),
      weekMeal('2026-12-23', 4, { name: 'Budín de avena', foodSource: 'recipe', createdAt: '2026-12-23T08:00:00Z' }),
      weekMeal('2026-12-24', 4, { name: 'Budín de avena', foodSource: 'recipe', createdAt: '2026-12-24T08:00:00Z' }),
      weekMeal('2026-12-28', 4, { name: 'Budín de avena', foodSource: 'recipe', createdAt: '2026-12-28T08:00:00Z' }),
      weekMeal('2026-12-27', 38, { name: 'Pechuga a la plancha', createdAt: '2026-12-27T13:00:00Z' }),
      weekMeal('2026-12-28', 38, { name: 'Pechuga a la plancha', createdAt: '2026-12-28T13:00:00Z' }),
      weekMeal('2026-12-29', 38, { name: 'Pechuga a la plancha', createdAt: '2026-12-29T13:00:00Z' }),
      weekMeal('2026-12-29', 38, { name: 'Pechuga a la plancha', createdAt: '2026-12-29T20:00:00Z' }),
      weekMeal('2026-12-23', 9, { name: 'Yogur natural con fruta' }),
      weekMeal('2026-12-28', 4, { name: 'Café con leche' }),
      weekMeal('2026-12-24', 4, { name: 'Café con leche' }),
      weekMeal('2026-12-26', 4, { name: 'Café con leche' }),
      weekMeal('2026-12-27', 4, { name: 'Café con leche' }),
      weekMeal('2026-12-28', 4, { name: 'Café  con  leche' }),
      weekMeal('2026-12-29', 4, { name: 'Café con leche' }),
      weekMeal('2026-12-29', 9, { name: 'Yogur natural con fruta' }),
      weekMeal('2026-12-29', 12, { name: 'Solo una vez' }),
    ]
    const top = topRepeatedMeals(meals)
    expect(top.map((row) => ({ name: row.name, count: row.count, avg: row.avgProtein, recipe: row.isRecipe }))).toEqual([
      { name: 'Café con leche', count: 6, avg: 4, recipe: false },
      { name: 'Pechuga a la plancha', count: 4, avg: 38, recipe: false },
      { name: 'Ensalada mixta con oliva', count: 3, avg: 5, recipe: false },
      { name: 'Budín de avena', count: 3, avg: 4, recipe: true },
      { name: 'Yogur natural con fruta', count: 2, avg: 9, recipe: false },
    ])
    expect(top.some((row) => row.name === 'Solo una vez')).toBe(false)
  })
})

describe('resumen semanal: calorías y composición (D6)', () => {
  it('promedia calorías de días cerrados anotados y arma la composición', () => {
    const today = '2026-12-29'
    const meals = [
      weekMeal('2026-12-23', 20, { carbsG: 40, fatG: 10, kcal: 330 }),
      weekMeal('2026-12-24', 20, { carbsG: 40, fatG: 10, kcal: 330 }),
      weekMeal('2026-12-26', 10, { carbsG: null, fatG: null, kcal: 200 }),
      weekMeal(today, 15, { carbsG: 20, fatG: 5, kcal: 185 }),
    ]
    const bars = buildWeekDayBars(meals, '2026-12-23', '2026-12-29', today, 90)
    const closed = closedLoggedIsos(bars, today)
    expect(closed).toEqual(['2026-12-23', '2026-12-24', '2026-12-26'])
    const secondary = weekSecondaryTotals(meals, closed)
    expect(secondary?.avgKcal).toBe(Math.round((330 + 330 + 0) / 3))
    expect(secondary?.incompleteCount).toBe(1)
    expect(secondary?.phrase).toBeTruthy()
    expect(secondary?.shares).not.toBeNull()
  })
})
