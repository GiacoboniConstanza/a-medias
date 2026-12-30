import {
  argentinaHour,
  argentinaISO,
  foodNameKey,
  formatAmount,
  formatPortionGrams,
  mealNamesForType,
  mealTypeForContext,
  type FoodSource,
  type MealType,
} from './meals.ts'
import {
  formatRecipePortionsLabel,
  macrosForPortions,
  macrosPerServing,
  type RecipeIngredientInput,
} from './recipes.ts'

const NBSP = '\u00A0'
const MOMENT_ORDER = ['desayuno', 'almuerzo', 'merienda', 'cena'] as const
type MainMealType = (typeof MOMENT_ORDER)[number]

const KNOWN_FORMS: Record<string, { singular: string; plural: string }> = {
  porción: { singular: 'porción', plural: 'porciones' },
  porciones: { singular: 'porción', plural: 'porciones' },
  plato: { singular: 'plato', plural: 'platos' },
  platos: { singular: 'plato', plural: 'platos' },
  taza: { singular: 'taza', plural: 'tazas' },
  tazas: { singular: 'taza', plural: 'tazas' },
  cucharada: { singular: 'cucharada', plural: 'cucharadas' },
  cucharadas: { singular: 'cucharada', plural: 'cucharadas' },
  cucharadita: { singular: 'cucharadita', plural: 'cucharaditas' },
  cucharaditas: { singular: 'cucharadita', plural: 'cucharaditas' },
  rebanada: { singular: 'rebanada', plural: 'rebanadas' },
  rebanadas: { singular: 'rebanada', plural: 'rebanadas' },
  unidad: { singular: 'unidad', plural: 'unidades' },
  unidades: { singular: 'unidad', plural: 'unidades' },
  vaso: { singular: 'vaso', plural: 'vasos' },
  vasos: { singular: 'vaso', plural: 'vasos' },
  feta: { singular: 'feta', plural: 'fetas' },
  fetas: { singular: 'feta', plural: 'fetas' },
  trozo: { singular: 'trozo', plural: 'trozos' },
  trozos: { singular: 'trozo', plural: 'trozos' },
  pedazo: { singular: 'pedazo', plural: 'pedazos' },
  pedazos: { singular: 'pedazo', plural: 'pedazos' },
  sobre: { singular: 'sobre', plural: 'sobres' },
  sobres: { singular: 'sobre', plural: 'sobres' },
  lata: { singular: 'lata', plural: 'latas' },
  latas: { singular: 'lata', plural: 'latas' },
  barra: { singular: 'barra', plural: 'barras' },
  barras: { singular: 'barra', plural: 'barras' },
  huevo: { singular: 'huevo', plural: 'huevos' },
  huevos: { singular: 'huevo', plural: 'huevos' },
  galletita: { singular: 'galletita', plural: 'galletitas' },
  galletitas: { singular: 'galletita', plural: 'galletitas' },
  pieza: { singular: 'pieza', plural: 'piezas' },
  piezas: { singular: 'pieza', plural: 'piezas' },
  chica: { singular: 'chica', plural: 'chicas' },
  chicas: { singular: 'chica', plural: 'chicas' },
  chico: { singular: 'chico', plural: 'chicos' },
  chicos: { singular: 'chico', plural: 'chicos' },
  mediana: { singular: 'mediana', plural: 'medianas' },
  medianas: { singular: 'mediana', plural: 'medianas' },
  mediano: { singular: 'mediano', plural: 'medianos' },
  medianos: { singular: 'mediano', plural: 'medianos' },
  grande: { singular: 'grande', plural: 'grandes' },
  grandes: { singular: 'grande', plural: 'grandes' },
  pote: { singular: 'pote', plural: 'potes' },
  potes: { singular: 'pote', plural: 'potes' },
}

const STOP_PREPS = new Set(['de', 'del', 'con', 'sin', 'para', 'en', 'a'])
const SIZE_LABELS = new Set(['chica', 'chico', 'mediana', 'mediano', 'grande', 'chicas', 'chicos', 'medianas', 'medianos', 'grandes'])

export type SuggestionMeal = {
  name: string
  mealType: MealType
  eatenOn: string
  proteinG: number | null
  carbsG?: number | null
  fatG?: number | null
  kcal?: number | null
  portionLabel: string | null
  portionQty: number | null
  portionGrams: number | null
  foodSource: FoodSource | null
  foodRef: string | null
  brand?: string | null
  createdAt: string
}

export type SuggestionSaved = {
  id: string
  name: string
  proteinG: number | null
  carbsG?: number | null
  fatG?: number | null
  kcal?: number | null
  portionLabel: string | null
  portionQty: number | null
  portionGrams: number | null
  foodSource: FoodSource | null
  foodRef: string | null
  isFavorite: boolean
}

export type SuggestionRecipe = {
  id: string
  name: string
  servings: number
  /** Valor original antes de `?? 1`. Si es null, se descarta (spec §4.2). */
  servingsOriginal?: number | null
  ingredients: readonly RecipeIngredientInput[]
}

export type ProteinSuggestion = {
  kind: 'cubre' | 'parcial'
  name: string
  quantityLabel: string
  proteinG: number
  mealType: MealType
  /** Texto del momento, con NBSP donde no debe cortar. */
  momentPhrase: string
  phrase: string
  ariaLabel: string
  openFood: { name: string; savedId?: string; recipeId?: string }
}

export type SuggestionInput = {
  offset: -1 | 0 | 1
  todayIso: string
  now?: Date
  proteinGoal: number | null
  todayMeals: readonly SuggestionMeal[]
  recentMeals: readonly SuggestionMeal[]
  savedFoods: readonly SuggestionSaved[]
  recipes: readonly SuggestionRecipe[]
}

function isMainMeal(type: MealType): type is MainMealType {
  return (MOMENT_ORDER as readonly string[]).includes(type)
}

function momentIndex(type: MainMealType): number {
  return MOMENT_ORDER.indexOf(type)
}

export function momentPhraseFor(mealType: MealType, asColacion = false): string {
  if (asColacion || mealType === 'snack') return `en una${NBSP}colación`
  if (mealType === 'desayuno') return `en el${NBSP}desayuno`
  if (mealType === 'almuerzo') return `en el${NBSP}almuerzo`
  if (mealType === 'merienda') return `en la${NBSP}merienda`
  return `en la${NBSP}cena`
}

export function addActionLabel(mealType: MealType, asColacion = false): string {
  if (asColacion || mealType === 'snack') return 'Agregar a una colación'
  if (mealType === 'desayuno') return 'Agregar al desayuno'
  if (mealType === 'almuerzo') return 'Agregar al almuerzo'
  if (mealType === 'merienda') return 'Agregar a la merienda'
  return 'Agregar a la cena'
}

/** Argentina sin DST: UTC−3. Próximo cambio de franja (5, 11, 16, 20 o 0). */
export function msUntilNextArgentinaMoment(now = new Date()): number {
  const hour = argentinaHour(now)
  const boundaries = [5, 11, 16, 20, 24]
  const nextHour = boundaries.find((h) => h > hour) ?? 24
  const iso = argentinaISO(now)
  const [y, m, d] = iso.split('-').map(Number)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(now)
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0)
  const second = Number(parts.find((part) => part.type === 'second')?.value ?? 0)
  const msIntoHour = (minute * 60 + second) * 1000 + (now.getMilliseconds() % 1000)
  // Hora AR actual expresada como instante UTC (AR = UTC−3).
  const nowArAsUtc = Date.UTC(y, m - 1, d, hour, 0, 0) + msIntoHour
  const targetArAsUtc =
    nextHour === 24
      ? Date.UTC(y, m - 1, d + 1, 0, 0, 0)
      : Date.UTC(y, m - 1, d, nextHour, 0, 0)
  return Math.max(0, targetArAsUtc - nowArAsUtc)
}

function formatSuggestionNumber(value: number): string | null {
  if (!Number.isFinite(value) || value <= 0) return null
  if (value === 0.5) return '½'
  if (Number.isInteger(value)) return String(value)
  const whole = Math.floor(value)
  if (value - whole === 0.5 && whole >= 1) return `${whole}${NBSP}½`
  // Otros decimales: coma, sin redondear a medias.
  return String(value).replace('.', ',')
}

function pluralizeWord(word: string, plural: boolean): string | null {
  const lower = word.toLocaleLowerCase('es')
  const known = KNOWN_FORMS[lower]
  if (known) {
    // Spec §6.1: la unidad va en minúscula.
    return plural ? known.plural : known.singular
  }
  if (!plural) {
    // Intentar singularizar formas en -s desconocidas: devolver tal cual en minúscula.
    return lower
  }
  if (/[aeiouáéíóú]$/i.test(lower)) return `${lower}s`
  if (lower.endsWith('z')) return `${lower.slice(0, -1)}ces`
  if (/(ón|án|én|ín)$/i.test(lower)) {
    const base = lower.replace(/[óáéí]n$/i, (m) => {
      const map: Record<string, string> = { ó: 'o', á: 'a', é: 'e', í: 'i' }
      return `${map[m[0]!.toLocaleLowerCase('es')] ?? m[0]}n`
    })
    return `${base}es`
  }
  if (lower.endsWith('s')) return null
  if (/[bcdfghjklmnpqrstvwxyz]$/i.test(lower)) return `${lower}es`
  return null
}

function pluralizeUnitPhrase(unit: string, plural: boolean): string | null {
  const tokens = unit.trim().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return null
  const out: string[] = []
  let pluralizing = true
  for (const token of tokens) {
    const lower = token.toLocaleLowerCase('es')
    if (STOP_PREPS.has(lower)) {
      pluralizing = false
      out.push(lower)
      continue
    }
    if (!pluralizing) {
      out.push(lower)
      continue
    }
    const form = pluralizeWord(token, plural)
    if (form == null) return null
    out.push(form)
  }
  return out.join(' ')
}

function parseLeadingAmount(label: string): { amount: number; rest: string } | null {
  const trimmed = label.trim()
  const half = trimmed.match(/^½(?:\s+|$)/)
  if (half) return { amount: 0.5, rest: trimmed.slice(half[0].length).trim() }
  const mixed = trimmed.match(/^(\d+)\s+½(?:\s+|$)/)
  if (mixed) return { amount: Number(mixed[1]) + 0.5, rest: trimmed.slice(mixed[0].length).trim() }
  const decimal = trimmed.match(/^(\d+[.,]\d+)(?:\s+|$)/)
  if (decimal) {
    return { amount: Number(decimal[1].replace(',', '.')), rest: trimmed.slice(decimal[0].length).trim() }
  }
  const int = trimmed.match(/^(\d+)(?:\s+|$)/)
  if (int) return { amount: Number(int[1]), rest: trimmed.slice(int[0].length).trim() }
  return null
}

/** Formateador de cantidad solo para la frase de sugerencia (§6.1). */
export function suggestionQuantityLabel(input: {
  label?: string | null
  qty?: number | null
  grams?: number | null
  foodSource?: FoodSource | null
}): string | null {
  const qty = input.qty != null && input.qty > 0 ? input.qty : 1

  if (input.foodSource === 'recipe') {
    return formatRecipePortionsLabel(qty).replace(/ /g, NBSP)
  }

  const rawLabel = (input.label ?? '').trim()
  const label = rawLabel || 'porción'
  const compact = label.replace(/\s+/g, '').toLocaleLowerCase('es')

  if (compact === 'g' || compact === 'gr' || compact === 'gramo' || compact === 'gramos') {
    if (input.grams == null || !(input.grams > 0)) return null
    return `${formatPortionGrams(input.grams)}${NBSP}g`
  }

  const weightVol = label.match(/^(\d+(?:[.,]\d+)?)\s*(g|ml)$/i)
  if (weightVol) {
    const unitAmount = Number(weightVol[1].replace(',', '.'))
    if (!Number.isFinite(unitAmount) || unitAmount <= 0) return null
    const total = unitAmount * qty
    return `${formatPortionGrams(total)}${NBSP}${weightVol[2].toLocaleLowerCase('es')}`
  }

  if (SIZE_LABELS.has(label.toLocaleLowerCase('es'))) {
    if (input.grams != null && input.grams > 0) {
      return `${formatPortionGrams(input.grams)}${NBSP}g`
    }
    const form = pluralizeUnitPhrase(label, qty > 1)
    if (form == null) return null
    const num = formatSuggestionNumber(qty)
    if (num == null) return null
    return `${num}${NBSP}${form}`
  }

  const leading = parseLeadingAmount(label)
  const unitPart = leading ? leading.rest : label
  const baseAmount = leading ? leading.amount : 1
  const totalAmount = baseAmount * qty
  if (!unitPart) {
    if (input.grams != null && input.grams > 0) {
      return `${formatPortionGrams(input.grams)}${NBSP}g`
    }
    return null
  }

  const unit = pluralizeUnitPhrase(unitPart, totalAmount > 1)
  if (unit == null) {
    if (input.grams != null && input.grams > 0) {
      return `${formatPortionGrams(input.grams)}${NBSP}g`
    }
    return null
  }
  const num = formatSuggestionNumber(totalAmount)
  if (num == null) return null
  return `${num}${NBSP}${unit}`
}

type Candidate = {
  name: string
  proteinG: number
  quantityLabel: string
  group: 'favorito' | 'reciente' | 'receta'
  openFood: { name: string; savedId?: string; recipeId?: string }
  /** Para desempatar dentro del grupo: menor índice = primero. */
  order: number
}

function filterPastOrToday(rows: readonly SuggestionMeal[], todayIso: string): SuggestionMeal[] {
  return rows.filter((row) => row.eatenOn <= todayIso)
}

function countInMoment(rows: readonly SuggestionMeal[], mealType: MealType, key: string): number {
  let n = 0
  for (const row of rows) {
    if (row.mealType === mealType && foodNameKey(row.name) === key) n += 1
  }
  return n
}

function latestInMoment(
  rows: readonly SuggestionMeal[],
  mealType: MealType,
  key: string,
): SuggestionMeal | null {
  let best: SuggestionMeal | null = null
  for (const row of rows) {
    if (row.mealType !== mealType) continue
    if (foodNameKey(row.name) !== key) continue
    if (!best || row.createdAt > best.createdAt) best = row
  }
  return best
}

function latestAny(rows: readonly SuggestionMeal[], key: string): SuggestionMeal | null {
  let best: SuggestionMeal | null = null
  for (const row of rows) {
    if (foodNameKey(row.name) !== key) continue
    if (!best || row.createdAt > best.createdAt) best = row
  }
  return best
}

function recipeById(recipes: readonly SuggestionRecipe[], id: string | null | undefined): SuggestionRecipe | null {
  if (!id) return null
  return recipes.find((recipe) => recipe.id === id) ?? null
}

function resolveRecipeMacros(
  recipe: SuggestionRecipe,
  qty: number,
): { proteinG: number; name: string } | null {
  if (recipe.servingsOriginal === null) return null
  if (!Number.isFinite(recipe.servings) || recipe.servings < 1) return null
  const per = macrosPerServing(recipe.ingredients, recipe.servings)
  if (per.incompleteCount > 0) return null
  if (per.proteinG == null || !Number.isFinite(per.proteinG) || per.proteinG <= 0) return null
  const macros = macrosForPortions(recipe.ingredients, recipe.servings, qty)
  if (macros.proteinG == null || !Number.isFinite(macros.proteinG) || macros.proteinG <= 0) return null
  return { proteinG: macros.proteinG, name: recipe.name }
}

function buildFromPortion(input: {
  name: string
  proteinG: number | null
  portionLabel: string | null
  portionQty: number | null
  portionGrams: number | null
  foodSource: FoodSource | null
  foodRef: string | null
  savedId?: string
  recipes: readonly SuggestionRecipe[]
  group: Candidate['group']
  order: number
}): Candidate | null {
  const qty = input.portionQty != null && input.portionQty > 0 ? input.portionQty : 1

  if (input.foodSource === 'recipe' && input.foodRef) {
    const recipe = recipeById(input.recipes, input.foodRef)
    if (recipe) {
      const resolved = resolveRecipeMacros(recipe, qty)
      if (!resolved) return null
      const quantityLabel = suggestionQuantityLabel({
        label: input.portionLabel,
        qty,
        grams: input.portionGrams,
        foodSource: 'recipe',
      })
      if (!quantityLabel) return null
      return {
        name: resolved.name,
        proteinG: resolved.proteinG,
        quantityLabel,
        group: input.group,
        order: input.order,
        openFood: {
          name: resolved.name,
          ...(input.savedId ? { savedId: input.savedId } : {}),
          recipeId: recipe.id,
        },
      }
    }
    // Receta borrada: valores históricos de la fila.
  }

  if (input.proteinG == null || !Number.isFinite(input.proteinG) || input.proteinG <= 0) return null
  const quantityLabel = suggestionQuantityLabel({
    label: input.portionLabel,
    qty,
    grams: input.portionGrams,
    foodSource: input.foodSource === 'recipe' ? 'recipe' : input.foodSource,
  })
  if (!quantityLabel) return null

  const openFood: Candidate['openFood'] = { name: input.name }
  if (input.savedId) openFood.savedId = input.savedId
  if (input.foodSource === 'recipe' && input.foodRef) openFood.recipeId = input.foodRef

  return {
    name: input.name,
    proteinG: input.proteinG,
    quantityLabel,
    group: input.group,
    order: input.order,
    openFood,
  }
}

function covers(p: number, falta: number): boolean {
  return p >= falta && p <= 2 * falta
}

function partial(p: number, falta: number): boolean {
  return p < falta && p >= falta / 2 && Math.round(p) >= 1
}

function pickBest(candidates: Candidate[], falta: number, mode: 'cubre' | 'parcial'): Candidate | null {
  const pool =
    mode === 'cubre'
      ? candidates.filter((c) => covers(c.proteinG, falta))
      : candidates.filter((c) => partial(c.proteinG, falta))
  if (pool.length === 0) return null
  pool.sort((a, b) => {
    if (mode === 'cubre') {
      if (a.proteinG !== b.proteinG) return a.proteinG - b.proteinG
    } else if (a.proteinG !== b.proteinG) {
      return b.proteinG - a.proteinG
    }
    const groupRank = { favorito: 0, reciente: 1, receta: 2 }
    if (groupRank[a.group] !== groupRank[b.group]) return groupRank[a.group] - groupRank[b.group]
    return a.order - b.order
  })
  return pool[0] ?? null
}

function eatenTodayKeys(todayMeals: readonly SuggestionMeal[]): {
  names: Set<string>
  recipeRefs: Set<string>
} {
  const names = new Set<string>()
  const recipeRefs = new Set<string>()
  for (const meal of todayMeals) {
    names.add(foodNameKey(meal.name))
    if (meal.foodSource === 'recipe' && meal.foodRef) recipeRefs.add(meal.foodRef)
  }
  return { names, recipeRefs }
}

function alreadyEaten(candidate: Candidate, eaten: ReturnType<typeof eatenTodayKeys>): boolean {
  if (eaten.names.has(foodNameKey(candidate.name))) return true
  if (candidate.openFood.recipeId && eaten.recipeRefs.has(candidate.openFood.recipeId)) return true
  return false
}

function applyD6(candidates: Candidate[], todayMeals: readonly SuggestionMeal[]): Candidate[] {
  if (candidates.length === 0) return candidates
  const eaten = eatenTodayKeys(todayMeals)
  const fresh = candidates.filter((c) => !alreadyEaten(c, eaten))
  return fresh.length > 0 ? fresh : candidates
}

function buildMomentCandidates(
  mealType: MealType | 'any',
  recents: readonly SuggestionMeal[],
  saved: readonly SuggestionSaved[],
  recipes: readonly SuggestionRecipe[],
): Candidate[] {
  const favorites = saved.filter((row) => row.isFavorite)
  const momentKeys =
    mealType === 'any'
      ? new Set(recents.map((row) => foodNameKey(row.name)))
      : mealNamesForType(recents, mealType)

  const favoriteCandidates: Candidate[] = []
  const favSorted = [...favorites]
    .filter((row) => momentKeys.has(foodNameKey(row.name)))
    .map((row) => {
      const key = foodNameKey(row.name)
      const count =
        mealType === 'any'
          ? recents.filter((r) => foodNameKey(r.name) === key).length
          : countInMoment(recents, mealType, key)
      return { row, key, count }
    })
    .sort((a, b) => b.count - a.count || a.row.name.localeCompare(b.row.name, 'es', { sensitivity: 'base' }))

  favSorted.forEach((entry, order) => {
    let source: {
      name: string
      proteinG: number | null
      portionLabel: string | null
      portionQty: number | null
      portionGrams: number | null
      foodSource: FoodSource | null
      foodRef: string | null
    } = entry.row

    if (entry.row.proteinG == null) {
      const recent =
        mealType === 'any'
          ? latestAny(recents, entry.key)
          : latestInMoment(recents, mealType, entry.key)
      if (!recent) return
      source = {
        name: recent.name,
        proteinG: recent.proteinG,
        portionLabel: recent.portionLabel,
        portionQty: recent.portionQty,
        portionGrams: recent.portionGrams,
        foodSource: recent.foodSource,
        foodRef: recent.foodRef,
      }
    }

    const candidate = buildFromPortion({
      ...source,
      savedId: entry.row.id,
      recipes,
      group: 'favorito',
      order,
    })
    if (candidate) favoriteCandidates.push(candidate)
  })

  const favoriteKeys = new Set(favoriteCandidates.map((c) => foodNameKey(c.name)))

  type Acc = { item: SuggestionMeal; count: number; lastAt: string }
  const byKey = new Map<string, Acc>()
  for (const meal of recents) {
    const key = foodNameKey(meal.name)
    if (favoriteKeys.has(key)) continue
    if (mealType !== 'any' && meal.mealType !== mealType) {
      // Solo acumular filas del momento; el contador es por momento.
      continue
    }
    const prev = byKey.get(key)
    if (!prev) {
      byKey.set(key, { item: meal, count: 1, lastAt: meal.createdAt })
      continue
    }
    prev.count += 1
    if (meal.createdAt > prev.lastAt) {
      prev.lastAt = meal.createdAt
    }
  }

  // Reemplazar cada item por la fila del momento (§4.2).
  const recentEntries = [...byKey.entries()].map(([key, acc]) => {
    const row =
      mealType === 'any' ? latestAny(recents, key) : latestInMoment(recents, mealType, key)
    return { key, count: acc.count, lastAt: acc.lastAt, item: row ?? acc.item }
  })
  recentEntries.sort(
    (a, b) =>
      b.count - a.count ||
      b.lastAt.localeCompare(a.lastAt) ||
      a.item.name.localeCompare(b.item.name, 'es'),
  )

  const recentCandidates: Candidate[] = []
  recentEntries.forEach((entry, order) => {
    const candidate = buildFromPortion({
      name: entry.item.name,
      proteinG: entry.item.proteinG,
      portionLabel: entry.item.portionLabel,
      portionQty: entry.item.portionQty,
      portionGrams: entry.item.portionGrams,
      foodSource: entry.item.foodSource,
      foodRef: entry.item.foodRef,
      recipes,
      group: 'reciente',
      order,
    })
    if (candidate) recentCandidates.push(candidate)
  })

  const usedRecipeIds = new Set<string>()
  for (const c of [...favoriteCandidates, ...recentCandidates]) {
    if (c.openFood.recipeId) usedRecipeIds.add(c.openFood.recipeId)
  }

  const recipeCandidates: Candidate[] = []
  const recipeSorted = [...recipes].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
  recipeSorted.forEach((recipe, order) => {
    if (usedRecipeIds.has(recipe.id)) return
    const resolved = resolveRecipeMacros(recipe, 1)
    if (!resolved) return
    const quantityLabel = suggestionQuantityLabel({ qty: 1, foodSource: 'recipe' })
    if (!quantityLabel) return
    recipeCandidates.push({
      name: resolved.name,
      proteinG: resolved.proteinG,
      quantityLabel,
      group: 'receta',
      order,
      openFood: { name: resolved.name, recipeId: recipe.id },
    })
  })

  return [...favoriteCandidates, ...recentCandidates, ...recipeCandidates]
}

function selectInCandidates(
  candidates: Candidate[],
  falta: number,
  todayMeals: readonly SuggestionMeal[],
): Candidate | null {
  const filtered = applyD6(
    candidates.filter((c) => covers(c.proteinG, falta) || partial(c.proteinG, falta)),
    todayMeals,
  )
  const byGroup = (group: Candidate['group']) => filtered.filter((c) => c.group === group)

  for (const mode of ['cubre', 'parcial'] as const) {
    for (const group of ['favorito', 'reciente', 'receta'] as const) {
      const pick = pickBest(byGroup(group), falta, mode)
      if (pick) return pick
    }
  }
  return null
}

function typesWithMeals(todayMeals: readonly SuggestionMeal[]): Set<MealType> {
  const set = new Set<MealType>()
  for (const meal of todayMeals) set.add(meal.mealType)
  return set
}

function emptyMomentsFrom(base: MainMealType, occupied: Set<MealType>): MainMealType[] {
  const start = momentIndex(base)
  const empty: MainMealType[] = []
  for (let i = start; i < MOMENT_ORDER.length; i++) {
    const type = MOMENT_ORDER[i]!
    if (!occupied.has(type)) empty.push(type)
  }
  return empty
}

function toSuggestion(
  candidate: Candidate,
  mealType: MealType,
  asColacion: boolean,
  kind: 'cubre' | 'parcial',
): ProteinSuggestion {
  const momentPhrase = momentPhraseFor(mealType, asColacion)
  const g = formatAmount(candidate.proteinG)
  const phrase =
    kind === 'cubre'
      ? `Con ${candidate.quantityLabel} de ${candidate.name} ${momentPhrase} llegás.`
      : `Con ${candidate.quantityLabel} de ${candidate.name} ${momentPhrase} sumás ${g}${NBSP}g.`
  const ariaLabel = `${phrase} ${addActionLabel(mealType, asColacion)}`
  return {
    kind,
    name: candidate.name,
    quantityLabel: candidate.quantityLabel,
    proteinG: candidate.proteinG,
    mealType: asColacion ? 'snack' : mealType,
    momentPhrase,
    phrase,
    ariaLabel,
    openFood: candidate.openFood,
  }
}

function kindOf(candidate: Candidate, falta: number): 'cubre' | 'parcial' {
  return covers(candidate.proteinG, falta) ? 'cubre' : 'parcial'
}

/**
 * Elige la sugerencia de proteína del día (issue #15).
 * Pura: sin I/O. Devuelve null si no debe aparecer (D2).
 */
export function chooseProteinSuggestion(input: SuggestionInput): ProteinSuggestion | null {
  if (input.offset !== 0) return null
  const goal = input.proteinGoal
  if (goal == null || !(goal > 0)) return null
  if (input.todayMeals.length === 0) return null

  const eatenProtein = input.todayMeals.reduce((sum, meal) => sum + (meal.proteinG ?? 0), 0)
  if (eatenProtein >= goal) return null
  const falta = goal - eatenProtein
  if (Math.round(falta) < 1) return null

  const now = input.now ?? new Date()
  const todayIso = input.todayIso
  const recents = filterPastOrToday(input.recentMeals, todayIso)
  const occupied = typesWithMeals(input.todayMeals)
  const base = mealTypeForContext(todayIso, now)
  const baseMain: MainMealType = isMainMeal(base) ? base : 'almuerzo'
  const empty = emptyMomentsFrom(baseMain, occupied)

  const tryMoment = (mealType: MealType | 'any', navigateAs: MealType, asColacion: boolean) => {
    const candidates = buildMomentCandidates(mealType, recents, input.savedFoods, input.recipes)
    const pick = selectInCandidates(candidates, falta, input.todayMeals)
    if (!pick) return null
    return toSuggestion(pick, navigateAs, asColacion, kindOf(pick, falta))
  }

  if (empty.length === 0) {
    // D8: todos los momentos desde el base hasta la cena tienen comidas → colación.
    return tryMoment('snack', 'snack', true) ?? tryMoment('any', 'snack', true)
  }

  for (const moment of empty) {
    const hit = tryMoment(moment, moment, false)
    if (hit) return hit
  }
  if (!empty.includes('cena')) {
    const hit = tryMoment('cena', 'cena', false)
    if (hit) return hit
  }
  return null
}

/** Partes de la frase para renderizar el nombre en negrita. */
export function suggestionPhraseParts(suggestion: ProteinSuggestion): {
  before: string
  name: string
  after: string
} {
  const before = `Con ${suggestion.quantityLabel} de `
  const mid = `${before}${suggestion.name}`
  if (!suggestion.phrase.startsWith(mid)) {
    return { before: suggestion.phrase, name: '', after: '' }
  }
  return {
    before,
    name: suggestion.name,
    after: suggestion.phrase.slice(mid.length),
  }
}
