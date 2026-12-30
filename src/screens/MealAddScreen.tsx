import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useOutletContext } from 'react-router'
import type { AppChromeContext } from '../components/AppShell.tsx'
import { AppIcon } from '../components/AppIcon.tsx'
import { BarcodeScanButton, BarcodeScannerFlow } from '../components/BarcodeScanner.tsx'
import { MealPortionSheet, type PortionDraft } from '../components/MealPortionSheet.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { Button, Chip, Toast, inputClass } from '../components/ui.tsx'
import { useAuth } from '../context/AuthProvider.tsx'
import { useModules } from '../context/ModulesProvider.tsx'
import { initialMealTypeFromNav } from '../lib/meal-reminders.ts'
import { RecipePortionSheet, type RecipePortionDraft } from '../components/RecipePortionSheet.tsx'
import {
  createMeal,
  deleteMeal,
  deleteSavedFood,
  loadRecentMeals,
  loadRecipes,
  loadSavedFoods,
  searchCommonFoods,
  searchRecipes,
  setSavedFoodFavorite,
  upsertSavedFood,
  type CommonFoodRow,
  type MealRow,
  type RecipeRow,
  type SavedFoodRow,
} from '../lib/api.ts'
import {
  ARGENFOODS_ATTR_SHORT,
  ARGENFOODS_URL,
  MEAL_ICON,
  MEAL_LABEL,
  MEAL_TYPES,
  OFF_ATTR,
  addedSummaryNames,
  argentinaISO,
  foodNameKey,
  foodRowSubtitle,
  formatAmount,
  groupRecentsByMoment,
  isManualLegacy,
  matchesSearch,
  mealNamesForType,
  mealTypeForContext,
  mealTypeMomentLabel,
  parseMacro,
  portionDisplay,
  recentFromMeals,
  roundMacro,
  scalePer100,
  sortFavoritesByMoment,
  type FoodSource,
  type MealType,
} from '../lib/meals.ts'
import { MEAL_ROUTES } from '../lib/modules.ts'
import { offRowMeta, searchOpenFoodFacts, type OffProduct } from '../lib/openFoodFacts.ts'
import { formatRecipePortionsLabel, macrosPerServing } from '../lib/recipes.ts'

type Tab = 'recientes' | 'mios'
type LocationState = {
  eatenOn?: string
  mealType?: MealType
  openFood?: { name: string; savedId?: string; recipeId?: string }
  openRecipeId?: string
}

export function MealAddScreen() {
  const { profile } = useAuth()
  const { enabled, ready } = useModules()
  const navigate = useNavigate()
  const location = useLocation()
  const { setHideChrome } = useOutletContext<AppChromeContext>()
  const state = (location.state as LocationState | null) ?? {}
  const eatenOn = state.eatenOn ?? argentinaISO()
  const queryMomento = new URLSearchParams(location.search).get('momento')
  const [mealType, setMealType] = useState<MealType>(() =>
    initialMealTypeFromNav({
      stateMealType: state.mealType,
      queryMomento,
      fallback: mealTypeForContext(eatenOn),
    }),
  )
  const [mealPickerOpen, setMealPickerOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('recientes')
  const [query, setQuery] = useState('')
  const [recentAll, setRecentAll] = useState<MealRow[]>([])
  const [recent, setRecent] = useState<MealRow[]>([])
  const [saved, setSaved] = useState<SavedFoodRow[]>([])
  const [recipes, setRecipes] = useState<RecipeRow[]>([])
  const [recipeHits, setRecipeHits] = useState<RecipeRow[]>([])
  const [common, setCommon] = useState<CommonFoodRow[]>([])
  const [offProducts, setOffProducts] = useState<OffProduct[]>([])
  const [offStatus, setOffStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [draft, setDraft] = useState<PortionDraft | null>(null)
  const [recipeDraft, setRecipeDraft] = useState<RecipePortionDraft | null>(null)
  const [recipeQty, setRecipeQty] = useState(1)
  const [sheetMode, setSheetMode] = useState<'add' | 'saved'>('add')
  const [manualOpen, setManualOpen] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [added, setAdded] = useState<MealRow[]>([])
  const [toast, setToast] = useState<{ message: string; undo?: () => Promise<void> } | null>(null)
  const [keyboardCompact, setKeyboardCompact] = useState(false)
  const [error, setError] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setHideChrome(true)
    return () => setHideChrome(false)
  }, [setHideChrome])

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const sync = () => setKeyboardCompact(window.innerHeight - viewport.height > 120)
    sync()
    viewport.addEventListener('resize', sync)
    return () => viewport.removeEventListener('resize', sync)
  }, [])

  useEffect(() => {
    if (!profile) return
    let active = true
    Promise.all([loadRecentMeals(120), loadSavedFoods(), loadRecipes()])
      .then(async ([meals, foods, recipeRows]) => {
        if (!active) return
        setRecentAll(meals)
        setRecent(recentFromMeals(meals))
        setSaved(foods)
        setRecipes(recipeRows)
        const navState = (location.state as LocationState | null) ?? {}
        const openId = navState.openRecipeId
        const openFood = navState.openFood
        const keepNav = { eatenOn: navState.eatenOn, mealType: navState.mealType }
        const openRecipeDraft = (recipe: RecipeRow, qty = 1) => {
          setRecipeQty(qty)
          setRecipeDraft({
            recipeId: recipe.id,
            name: recipe.name,
            servings: recipe.servings,
            ingredients: recipe.ingredients,
            logged: null,
            recipeStillExists: true,
          })
        }
        const openDeletedRecipeDraft = (input: {
          recipeId: string | null
          name: string
          proteinG: number | null
          carbsG: number | null
          fatG: number | null
          kcal: number | null
          portionQty: number | null
        }) => {
          setRecipeQty(input.portionQty ?? 1)
          setRecipeDraft({
            recipeId: input.recipeId,
            name: input.name,
            servings: 1,
            ingredients: [],
            logged: {
              proteinG: input.proteinG,
              carbsG: input.carbsG,
              fatG: input.fatG,
              kcal: input.kcal,
              portionQty: input.portionQty ?? 1,
            },
            recipeStillExists: false,
          })
        }
        const openSavedDraft = (item: SavedFoodRow) => {
          setSheetMode('saved')
          const legacy = isManualLegacy(item) || item.foodSource === 'manual' || !item.portionLabel
          setDraft({
            name: item.name,
            proteinG: item.proteinG,
            carbsG: item.carbsG,
            fatG: item.fatG,
            kcal: item.kcal,
            portionLabel: item.portionLabel ?? 'porción',
            portionQty: item.portionQty ?? 1,
            portionGrams: item.portionGrams,
            foodSource: item.foodSource ?? 'manual',
            foodRef: item.foodRef,
            brand: item.brand,
            originLabel: 'De mis alimentos',
            attribution: item.foodSource === 'common' ? ARGENFOODS_ATTR_SHORT : null,
            portions:
              item.portions.length > 0
                ? item.portions
                : item.portionLabel && item.portionGrams
                  ? [{ label: item.portionLabel, grams: item.portionGrams, suggested: true }]
                  : legacy
                    ? [{ label: 'porción', grams: item.portionGrams ?? 100, suggested: true }]
                    : [],
            per100:
              item.proteinPer100 != null || item.carbsPer100 != null || item.fatPer100 != null
                ? {
                    protein: item.proteinPer100,
                    carbs: item.carbsPer100,
                    fat: item.fatPer100,
                    kcal: item.kcalPer100,
                  }
                : null,
            savedInMine: true,
          })
        }
        const openRecentDraft = (item: MealRow) => {
          if (item.foodSource === 'recipe' && item.foodRef) {
            const match = recipeRows.find((recipe) => recipe.id === item.foodRef)
            if (match) {
              openRecipeDraft(match, item.portionQty ?? 1)
              return
            }
            openDeletedRecipeDraft({
              recipeId: item.foodRef,
              name: item.name,
              proteinG: item.proteinG,
              carbsG: item.carbsG,
              fatG: item.fatG,
              kcal: item.kcal,
              portionQty: item.portionQty,
            })
            return
          }
          setSheetMode('add')
          setDraft({
            name: item.name,
            proteinG: item.proteinG,
            carbsG: item.carbsG,
            fatG: item.fatG,
            kcal: item.kcal,
            portionLabel: item.portionLabel,
            portionQty: item.portionQty ?? 1,
            portionGrams: item.portionGrams,
            foodSource: item.foodSource ?? 'manual',
            foodRef: item.foodRef,
            brand: item.brand,
            originLabel: item.foodSource === 'common' ? 'De la lista de todos los días' : 'Ya lo comiste',
            attribution:
              item.foodSource === 'common' ? ARGENFOODS_ATTR_SHORT : item.foodSource === 'off' ? OFF_ATTR : null,
            portions:
              item.portionLabel && item.portionGrams
                ? [
                    {
                      label: item.portionLabel,
                      grams: roundMacro(item.portionGrams / (item.portionQty ?? 1)),
                      suggested: true,
                    },
                  ]
                : [],
            per100: null,
            savedInMine: false,
          })
        }
        if (openId) {
          const match = recipeRows.find((row) => row.id === openId)
          if (match) openRecipeDraft(match, 1)
          window.history.replaceState(keepNav, '')
        } else if (openFood) {
          const todayIso = argentinaISO()
          const moment =
            navState.mealType ?? mealTypeForContext(navState.eatenOn ?? todayIso)
          if (openFood.recipeId && openFood.savedId) {
            const match = recipeRows.find((row) => row.id === openFood.recipeId)
            const fav = foods.find((row) => row.id === openFood.savedId)
            if (match) openRecipeDraft(match, fav?.portionQty ?? 1)
            else if (fav && fav.foodSource === 'recipe') {
              openDeletedRecipeDraft({
                recipeId: fav.foodRef,
                name: fav.name,
                proteinG: fav.proteinG,
                carbsG: fav.carbsG,
                fatG: fav.fatG,
                kcal: fav.kcal,
                portionQty: fav.portionQty,
              })
            }
          } else if (openFood.recipeId) {
            const match = recipeRows.find((row) => row.id === openFood.recipeId)
            if (match) openRecipeDraft(match, 1)
          } else if (openFood.savedId) {
            const fav = foods.find((row) => row.id === openFood.savedId)
            if (fav) {
              if (fav.foodSource === 'recipe') {
                const match = fav.foodRef ? recipeRows.find((row) => row.id === fav.foodRef) : null
                if (match) openRecipeDraft(match, fav.portionQty ?? 1)
                else {
                  openDeletedRecipeDraft({
                    recipeId: fav.foodRef,
                    name: fav.name,
                    proteinG: fav.proteinG,
                    carbsG: fav.carbsG,
                    fatG: fav.fatG,
                    kcal: fav.kcal,
                    portionQty: fav.portionQty,
                  })
                }
              } else {
                openSavedDraft(fav)
              }
            }
          } else if (openFood.name) {
            const key = foodNameKey(openFood.name)
            let best: MealRow | null = null
            for (const row of meals) {
              if (row.eatenOn > todayIso) continue
              if (foodNameKey(row.name) !== key) continue
              if (row.mealType !== moment) continue
              if (!best || row.createdAt > best.createdAt) best = row
            }
            if (best) openRecentDraft(best)
          }
          window.history.replaceState(keepNav, '')
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message)
      })
    return () => {
      active = false
    }
  }, [profile, location.state])

  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setCommon([])
      setRecipeHits([])
      setOffProducts([])
      setOffStatus('idle')
      return
    }
    let active = true
    searchCommonFoods(q)
      .then((rows) => {
        if (active) setCommon(rows)
      })
      .catch(() => {
        if (active) setCommon([])
      })
    searchRecipes(q)
      .then((rows) => {
        if (active) setRecipeHits(rows)
      })
      .catch(() => {
        if (active) setRecipeHits([])
      })
    return () => {
      active = false
    }
  }, [query])

  const filteredRecent = useMemo(() => {
    const list = query.trim() ? recent.filter((item) => matchesSearch(item.name, query)) : recent
    // RC12: una receta no se repite en «Ya lo comiste» si ya está en Recetas.
    if (!query.trim()) return list
    return list.filter((item) => item.foodSource !== 'recipe')
  }, [recent, query])
  const filteredSaved = useMemo(() => {
    if (!query.trim()) return []
    const recentKeys = new Set(
      filteredRecent.map((item) => item.name.trim().toLocaleLowerCase('es')),
    )
    return saved.filter(
      (item) =>
        matchesSearch(item.name, query) && !recentKeys.has(item.name.trim().toLocaleLowerCase('es')),
    )
  }, [saved, query, filteredRecent])
  const favorites = useMemo(() => {
    const momentKeys = mealNamesForType(recentAll, mealType)
    return sortFavoritesByMoment(
      saved.filter((item) => item.isFavorite),
      momentKeys,
    )
  }, [saved, recentAll, mealType])
  const favoriteKeys = useMemo(
    () => new Set(favorites.map((item) => foodNameKey(item.name))),
    [favorites],
  )
  const recentGroups = useMemo(
    () => groupRecentsByMoment(recentAll, mealType, favoriteKeys),
    [recentAll, mealType, favoriteKeys],
  )
  const sortedSaved = useMemo(() => {
    const momentKeys = mealNamesForType(recentAll, mealType)
    return sortFavoritesByMoment(saved, momentKeys)
  }, [saved, recentAll, mealType])
  const searching = query.trim().length > 0
  const recipeResults = searching ? recipeHits : []
  const localEmpty =
    searching &&
    recipeResults.length === 0 &&
    filteredRecent.length === 0 &&
    filteredSaved.length === 0 &&
    common.length === 0

  function isFavoriteName(name: string) {
    return favoriteKeys.has(foodNameKey(name))
  }

  async function toggleFavoriteFromRecent(item: MealRow) {
    if (!profile || !online) return
    const key = foodNameKey(item.name)
    const existing = saved.find((row) => foodNameKey(row.name) === key)
    try {
      if (existing) {
        const updated = await setSavedFoodFavorite(existing.id, !existing.isFavorite)
        setSaved((current) => current.map((row) => (row.id === updated.id ? updated : row)))
        return
      }
      const created = await upsertSavedFood({
        ownerId: profile.id,
        name: item.name,
        proteinG: item.proteinG,
        carbsG: item.carbsG,
        fatG: item.fatG,
        kcal: item.kcal,
        portionLabel: item.portionLabel,
        portionQty: item.portionQty,
        portionGrams: item.portionGrams,
        foodSource: item.foodSource,
        foodRef: item.foodRef,
        brand: item.brand,
        isFavorite: true,
      })
      setSaved((current) => {
        const without = current.filter(
          (row) => row.id !== created.id && foodNameKey(row.name) !== foodNameKey(created.name),
        )
        return [...without, created]
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos actualizar el favorito.')
    }
  }

  async function toggleFavoriteSaved(item: SavedFoodRow) {
    if (!online) return
    try {
      const updated = await setSavedFoodFavorite(item.id, !item.isFavorite)
      setSaved((current) => current.map((row) => (row.id === updated.id ? updated : row)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos actualizar el favorito.')
    }
  }

  if (!profile) return null
  if (ready && !enabled.includes('comidas')) return <Navigate to="/" replace />

  async function quickAdd(from: MealRow | SavedFoodRow) {
    if (!online) return
    try {
      const meal = await createMeal({
        ownerId: profile!.id,
        eatenOn,
        mealType,
        name: from.name,
        proteinG: from.proteinG,
        carbsG: from.carbsG,
        fatG: from.fatG,
        kcal: from.kcal,
        portionLabel: from.portionLabel,
        portionQty: from.portionQty,
        portionGrams: from.portionGrams,
        foodSource: from.foodSource ?? ('saved' as FoodSource),
        foodRef: from.foodRef,
        brand: from.brand,
      })
      setAdded((current) => [...current, meal])
      const qtyLabel =
        from.foodSource === 'recipe' && from.portionQty
          ? formatRecipePortionsLabel(from.portionQty)
          : null
      setToast({
        message: qtyLabel ? `Sumaste ${qtyLabel} de ${meal.name}.` : `Sumaste ${meal.name}.`,
        undo: async () => {
          await deleteMeal(meal.id)
          setAdded((current) => current.filter((item) => item.id !== meal.id))
        },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar.')
    }
  }

  function openRecipe(recipe: RecipeRow, qty = 1) {
    setRecipeQty(qty)
    setRecipeDraft({
      recipeId: recipe.id,
      name: recipe.name,
      servings: recipe.servings,
      ingredients: recipe.ingredients,
      logged: null,
      recipeStillExists: true,
    })
  }

  function openFromRecent(item: MealRow) {
    if (item.foodSource === 'recipe' && item.foodRef) {
      const match = recipes.find((recipe) => recipe.id === item.foodRef)
      if (match) {
        openRecipe(match, item.portionQty ?? 1)
        return
      }
      setRecipeQty(item.portionQty ?? 1)
      setRecipeDraft({
        recipeId: item.foodRef,
        name: item.name,
        servings: 1,
        ingredients: [],
        logged: {
          proteinG: item.proteinG,
          carbsG: item.carbsG,
          fatG: item.fatG,
          kcal: item.kcal,
          portionQty: item.portionQty ?? 1,
        },
        recipeStillExists: false,
      })
      return
    }
    setSheetMode('add')
    setDraft({
      name: item.name,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      kcal: item.kcal,
      portionLabel: item.portionLabel,
      portionQty: item.portionQty ?? 1,
      portionGrams: item.portionGrams,
      foodSource: item.foodSource ?? 'manual',
      foodRef: item.foodRef,
      brand: item.brand,
      originLabel: item.foodSource === 'common' ? 'De la lista de todos los días' : 'Ya lo comiste',
      attribution: item.foodSource === 'common' ? ARGENFOODS_ATTR_SHORT : item.foodSource === 'off' ? OFF_ATTR : null,
      portions:
        item.portionLabel && item.portionGrams
          ? [{ label: item.portionLabel, grams: roundMacro(item.portionGrams / (item.portionQty ?? 1)), suggested: true }]
          : [],
      per100: null,
      savedInMine: false,
    })
  }

  function openFromSaved(item: SavedFoodRow) {
    setSheetMode('saved')
    const legacy = isManualLegacy(item) || item.foodSource === 'manual' || !item.portionLabel
    setDraft({
      name: item.name,
      proteinG: item.proteinG,
      carbsG: item.carbsG,
      fatG: item.fatG,
      kcal: item.kcal,
      portionLabel: item.portionLabel ?? 'porción',
      portionQty: item.portionQty ?? 1,
      portionGrams: item.portionGrams,
      foodSource: item.foodSource ?? 'manual',
      foodRef: item.foodRef,
      brand: item.brand,
      originLabel: 'De mis alimentos',
      attribution: item.foodSource === 'common' ? ARGENFOODS_ATTR_SHORT : null,
      portions:
        item.portions.length > 0
          ? item.portions
          : item.portionLabel && item.portionGrams
            ? [{ label: item.portionLabel, grams: item.portionGrams, suggested: true }]
            : legacy
              ? [{ label: 'porción', grams: item.portionGrams ?? 100, suggested: true }]
              : [],
      per100:
        item.proteinPer100 != null || item.carbsPer100 != null || item.fatPer100 != null
          ? {
              protein: item.proteinPer100,
              carbs: item.carbsPer100,
              fat: item.fatPer100,
              kcal: item.kcalPer100,
            }
          : null,
      savedInMine: true,
    })
  }

  function openFromCommon(item: CommonFoodRow) {
    const suggested = item.portions.find((portion) => portion.suggested) ?? item.portions[0]
    const macros = suggested
      ? scalePer100(
          { protein: item.proteinPer100, carbs: item.carbsPer100, fat: item.fatPer100, kcal: item.kcalPer100 },
          suggested.grams,
        )
      : { proteinG: null, carbsG: null, fatG: null, kcal: null }
    setSheetMode('add')
    setDraft({
      name: item.name.replace(/ \(ejemplo\)$/i, ''),
      ...macros,
      portionLabel: suggested?.label ?? null,
      portionQty: 1,
      portionGrams: suggested?.grams ?? null,
      foodSource: 'common',
      foodRef: item.id,
      brand: null,
      originLabel: 'De la lista de todos los días',
      attribution: ARGENFOODS_ATTR_SHORT,
      portions: item.portions,
      per100: {
        protein: item.proteinPer100,
        carbs: item.carbsPer100,
        fat: item.fatPer100,
        kcal: item.kcalPer100,
      },
      savedInMine: false,
    })
  }

  function openFromOff(product: OffProduct) {
    const suggested = product.portions[0]
    const macros = suggested
      ? scalePer100(
          {
            protein: product.proteinPer100,
            carbs: product.carbsPer100,
            fat: product.fatPer100,
            kcal: product.kcalPer100,
          },
          suggested.grams,
        )
      : { proteinG: null, carbsG: null, fatG: null, kcal: null }
    setSheetMode('add')
    setDraft({
      name: product.name,
      ...macros,
      portionLabel: suggested?.label ?? 'Gramos',
      portionQty: 1,
      portionGrams: suggested?.grams ?? 100,
      foodSource: 'off',
      foodRef: product.code,
      brand: product.brand,
      originLabel: product.brand ? `${product.brand} · Open Food Facts` : 'Open Food Facts',
      attribution: OFF_ATTR,
      portions: product.portions,
      per100: {
        protein: product.proteinPer100,
        carbs: product.carbsPer100,
        fat: product.fatPer100,
        kcal: product.kcalPer100,
      },
      savedInMine: false,
      missing: product.missing,
    })
  }

  async function searchOff() {
    if (!query.trim() || !online) return
    setOffStatus('loading')
    const result = await searchOpenFoodFacts(query)
    if (!result.ok) {
      setOffStatus('error')
      setOffProducts([])
      return
    }
    setOffProducts(result.products)
    setOffStatus('done')
  }

  async function saveDraft(next: PortionDraft, saveInMine: boolean) {
    const meal = await createMeal({
      ownerId: profile!.id,
      eatenOn,
      mealType,
      name: next.name.trim().slice(0, 80),
      proteinG: next.proteinG,
      carbsG: next.carbsG,
      fatG: next.fatG,
      kcal: next.kcal,
      portionLabel: next.portionLabel,
      portionQty: next.portionQty,
      portionGrams: next.portionGrams,
      foodSource: next.foodSource,
      foodRef: next.foodRef,
      brand: next.brand,
    })
    if (saveInMine) {
      const savedFood = await upsertSavedFood({
        ownerId: profile!.id,
        name: next.name.trim().slice(0, 80),
        proteinG: next.proteinG,
        carbsG: next.carbsG,
        fatG: next.fatG,
        kcal: next.kcal,
        portionLabel: next.portionLabel,
        portionQty: next.portionQty,
        portionGrams: next.portionGrams,
        foodSource: next.foodSource,
        foodRef: next.foodRef,
        brand: next.brand,
        proteinPer100: next.per100?.protein ?? null,
        carbsPer100: next.per100?.carbs ?? null,
        fatPer100: next.per100?.fat ?? null,
        kcalPer100: next.per100?.kcal ?? null,
        portions: next.portions,
      })
      setSaved((current) => {
        const without = current.filter((item) => item.id !== savedFood.id && item.name.toLocaleLowerCase('es') !== savedFood.name.toLocaleLowerCase('es'))
        return [...without, savedFood].sort((a, b) => a.name.localeCompare(b.name, 'es'))
      })
    } else if (sheetMode === 'saved') {
      await deleteSavedFoodByNameSafe(profile!.id, next.name)
      setSaved((current) => current.filter((item) => item.name.toLocaleLowerCase('es') !== next.name.toLocaleLowerCase('es')))
    }
    setAdded((current) => [...current, meal])
    setDraft(null)
    setQuery('')
    setToast({
      message: `Sumaste ${meal.name}.`,
      undo: async () => {
        await deleteMeal(meal.id)
        setAdded((current) => current.filter((item) => item.id !== meal.id))
      },
    })
  }

  const inactive = !online

  return (
    <div className="min-h-dvh bg-crema">
      <header className={`scallop-b bg-azul px-4 ${keyboardCompact ? 'pb-3 pt-4' : 'pb-5 pt-4'}`}>
        <div className="flex items-center gap-2">
          <Link to="/comidas" aria-label="Volver" className="grid h-11 w-11 place-items-center text-tinta">
            <AppIcon name="arrow-left" />
          </Link>
          <h1 className="font-display text-[2.125rem] font-semibold leading-none text-tinta">Agregar</h1>
        </div>
        {!keyboardCompact ? (
          <div className="mt-3 flex items-center gap-2">
            <span className="text-sm font-semibold text-tinta">Se suma a</span>
            <button
              type="button"
              onClick={() => setMealPickerOpen(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-azul-ink bg-card px-3"
            >
              <AppIcon name={MEAL_ICON[mealType]} />
              <span className="font-semibold">{MEAL_LABEL[mealType]}</span>
              <AppIcon name="chevron-down" className="text-sm text-muted" />
            </button>
          </div>
        ) : null}
      </header>

      <div className="px-4 pt-4 pb-28">
        {!online ? (
          <p role="status" className="mb-3 rounded-2xl bg-rosa-claro px-3 py-3 text-sm font-semibold">
            Estás sin conexión. Para buscar y anotar hace falta internet. Cuando vuelva, seguí desde acá.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mb-3 text-sm font-bold text-tinta">
            {error}
          </p>
        ) : null}

        <label className="relative mb-3 block">
          <AppIcon name="magnifying-glass" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            ref={searchRef}
            value={query}
            disabled={inactive}
            onChange={(event) => {
              setQuery(event.target.value)
              setOffStatus('idle')
              setOffProducts([])
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void searchOff()
              }
            }}
            placeholder="Buscá qué comiste"
            enterKeyHint="search"
            className={`${inputClass} border-2 border-azul-ink bg-card pl-10 pr-12 disabled:border-dashed disabled:bg-fondo-desactivado`}
          />
          {query ? (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => setQuery('')}
              className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center"
            >
              <AppIcon name="xmark" />
            </button>
          ) : (
            <BarcodeScanButton disabled={inactive} onClick={() => setScanOpen(true)} />
          )}
        </label>

        {!searching ? (
          <>
            <div className="mb-2 flex gap-2">
              <Chip active={tab === 'recientes'} onClick={() => setTab('recientes')}>
                Recientes
              </Chip>
              <Chip active={tab === 'mios'} onClick={() => setTab('mios')}>
                Mis alimentos
              </Chip>
            </div>
            {tab === 'recientes' ? (
              <>
                <p className="mb-2 text-sm font-semibold text-muted">
                  Con el + lo sumás con la misma porción de la última vez.
                </p>
                {favorites.length > 0 ? (
                  <section className="mb-4">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <h2 className="inline-flex items-center gap-2 text-sm font-bold">
                        <AppIcon name="star" className="text-mostaza-ink" /> Favoritos
                      </h2>
                      <span className="text-sm font-semibold text-muted">Siempre arriba</span>
                    </div>
                    <div className="rounded-2xl border-2 border-azul-ink bg-card px-3">
                      <FoodList
                        inactive={inactive}
                        bordered={false}
                        items={favorites.map((item) => ({
                          key: item.id,
                          name: item.name,
                          detail: foodRowSubtitle({
                            label: item.portionLabel,
                            qty: item.portionQty,
                            grams: item.portionGrams,
                            proteinG: item.proteinG,
                            foodSource: item.foodSource,
                            manualLegacy:
                              isManualLegacy(item) || item.foodSource === 'manual' || !item.portionLabel,
                          }),
                          favorite: true,
                          onToggleFavorite: () => void toggleFavoriteSaved(item),
                          onOpen: () => openFromSaved(item),
                          onQuick: () => void quickAdd(item),
                        }))}
                      />
                    </div>
                  </section>
                ) : null}
                {recentGroups.forMoment.length > 0 ? (
                  <section className="mb-4">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <h2 className="inline-flex items-center gap-2 text-sm font-bold">
                        <AppIcon name="clock" className="text-azul-ink" /> Para tu{' '}
                        {mealTypeMomentLabel(mealType)}
                      </h2>
                      <span className="text-sm font-semibold text-muted">Por horario</span>
                    </div>
                    <FoodList
                      inactive={inactive}
                      items={recentGroups.forMoment.map((item) => ({
                        key: item.id,
                        name: item.name,
                        detail: foodRowSubtitle({
                          label: item.portionLabel,
                          qty: item.portionQty,
                          grams: item.portionGrams,
                          proteinG: item.proteinG,
                          foodSource: item.foodSource,
                          manualLegacy: isManualLegacy(item),
                        }),
                        favorite: false,
                        onToggleFavorite: () => void toggleFavoriteFromRecent(item),
                        onOpen: () => openFromRecent(item),
                        onQuick: () => void quickAdd(item),
                      }))}
                    />
                  </section>
                ) : null}
                {recentGroups.others.length > 0 ? (
                  <section>
                    {recentGroups.forMoment.length > 0 ? (
                      <h2 className="mb-1 inline-flex items-center gap-2 text-sm font-bold">
                        <AppIcon name="clock-rotate-left" /> Otros recientes
                      </h2>
                    ) : null}
                    <FoodList
                      inactive={inactive}
                      items={recentGroups.others.map((item) => ({
                        key: item.id,
                        name: item.name,
                        detail: foodRowSubtitle({
                          label: item.portionLabel,
                          qty: item.portionQty,
                          grams: item.portionGrams,
                          proteinG: item.proteinG,
                          foodSource: item.foodSource,
                          manualLegacy: isManualLegacy(item),
                        }),
                        favorite: false,
                        onToggleFavorite: () => void toggleFavoriteFromRecent(item),
                        onOpen: () => openFromRecent(item),
                        onQuick: () => void quickAdd(item),
                      }))}
                    />
                  </section>
                ) : null}
                {favorites.length === 0 &&
                recentGroups.forMoment.length === 0 &&
                recentGroups.others.length === 0 ? (
                  <p className="py-4 text-center text-sm font-semibold text-muted">
                    Todavía no anotaste comidas. Buscá arriba o cargá una a mano.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <FoodList
                  inactive={inactive}
                  items={sortedSaved.map((item) => ({
                    key: item.id,
                    name: item.name,
                    detail: foodRowSubtitle({
                      label: item.portionLabel,
                      qty: item.portionQty,
                      grams: item.portionGrams,
                      proteinG: item.proteinG,
                      foodSource: item.foodSource,
                      manualLegacy: isManualLegacy(item) || item.foodSource === 'manual' || !item.portionLabel,
                    }),
                    favorite: item.isFavorite,
                    onToggleFavorite: () => void toggleFavoriteSaved(item),
                    onOpen: () => openFromSaved(item),
                  }))}
                />
                <p className="mt-3 text-sm font-semibold text-muted">
                  Para sumar uno, prendé «Guardar en mis alimentos» cuando elegís la porción.
                </p>
              </>
            )}
          </>
        ) : (
          <div className="space-y-4">
            {localEmpty ? (
              <div className="py-4 text-center">
                <p className="font-display text-lg font-semibold">No encontramos «{query.trim()}».</p>
                <p className="mt-1 text-sm font-semibold text-muted">
                  No está en recetas, en lo que ya comiste ni en la lista de todos los días. Elegí cómo seguir:
                </p>
                <Button
                  className="mt-3"
                  variant="alt"
                  onClick={() =>
                    navigate(MEAL_ROUTES.recetaNueva, {
                      state: { presetName: query.trim(), fromAdd: true, eatenOn, mealType },
                    })
                  }
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    <AppIcon name="book-open" /> Armar una receta nueva
                  </span>
                </Button>
                <Button className="mt-2" variant="alt" onClick={() => setManualOpen(true)}>
                  Cargarlo a mano
                </Button>
                <p className="mt-1 text-sm font-semibold text-muted">
                  Si prendés «Guardar en mis alimentos», queda para la próxima.
                </p>
                {online && offStatus !== 'loading' && offStatus !== 'done' ? (
                  <Button className="mt-2" onClick={() => void searchOff()} disabled={inactive}>
                    <span className="inline-flex items-center justify-center gap-2">
                      <AppIcon name="box-open" /> Buscar «{query.trim()}» en productos envasados
                    </span>
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                <section>
                  <h2 className="mb-1 inline-flex items-center gap-2 text-sm font-bold">
                    <AppIcon name="book-open" /> Recetas
                  </h2>
                  {recipeResults.length === 0 ? (
                    <p className="text-sm font-semibold text-muted">No hay recetas con «{query.trim()}».</p>
                  ) : (
                    <FoodList
                      inactive={inactive}
                      items={recipeResults.map((recipe) => {
                        const per = macrosPerServing(recipe.ingredients, recipe.servings)
                        const last = recent.find(
                          (item) => item.foodSource === 'recipe' && item.foodRef === recipe.id,
                        )
                        const qty = last?.portionQty && last.portionQty > 0 ? last.portionQty : 1
                        return {
                          key: recipe.id,
                          name: recipe.name,
                          detail: foodRowSubtitle({
                            qty,
                            proteinG: last ? last.proteinG : per.proteinG,
                            foodSource: 'recipe',
                          }),
                          onOpen: () => openRecipe(recipe, qty),
                          onQuick: last ? () => void quickAdd(last) : undefined,
                          chevron: !last,
                        }
                      })}
                    />
                  )}
                </section>

                {filteredRecent.length > 0 || filteredSaved.length > 0 ? (
                  <section>
                    <h2 className="mb-1 inline-flex items-center gap-2 text-sm font-bold">
                      <AppIcon name="clock-rotate-left" /> Ya lo comiste
                    </h2>
                    <FoodList
                      inactive={inactive}
                      items={[
                        ...[...filteredRecent]
                          .sort((a, b) => Number(isFavoriteName(b.name)) - Number(isFavoriteName(a.name)))
                          .map((item) => ({
                            key: item.id,
                            name: item.name,
                            detail: foodRowSubtitle({
                              label: item.portionLabel,
                              qty: item.portionQty,
                              grams: item.portionGrams,
                              proteinG: item.proteinG,
                              foodSource: item.foodSource,
                            }),
                            favorite: isFavoriteName(item.name),
                            onToggleFavorite: () => void toggleFavoriteFromRecent(item),
                            onOpen: () => openFromRecent(item),
                            onQuick: () => void quickAdd(item),
                          })),
                        ...filteredSaved
                          .slice()
                          .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite))
                          .map((item) => ({
                            key: `saved-${item.id}`,
                            name: item.name,
                            detail: foodRowSubtitle({
                              label: item.portionLabel,
                              qty: item.portionQty,
                              grams: item.portionGrams,
                              proteinG: item.proteinG,
                              foodSource: item.foodSource,
                              manualLegacy:
                                isManualLegacy(item) || item.foodSource === 'manual' || !item.portionLabel,
                            }),
                            favorite: item.isFavorite,
                            onToggleFavorite: () => void toggleFavoriteSaved(item),
                            onOpen: () => openFromSaved(item),
                          })),
                      ]}
                    />
                  </section>
                ) : null}

                <section>
                  <h2 className="mb-1 text-sm font-bold">De todos los días</h2>
                  {common.length === 0 ? (
                    <p className="mb-2 text-sm font-semibold text-muted">No hay nada con «{query.trim()}».</p>
                  ) : null}
                  <FoodList
                    inactive={inactive}
                    items={common.map((item) => {
                      const portion = item.portions.find((entry) => entry.suggested) ?? item.portions[0]
                      const macros = portion
                        ? scalePer100(
                            {
                              protein: item.proteinPer100,
                              carbs: item.carbsPer100,
                              fat: item.fatPer100,
                              kcal: item.kcalPer100,
                            },
                            portion.grams,
                          )
                        : null
                      return {
                        key: item.id,
                        name: item.name.replace(/ \(ejemplo\)$/i, ''),
                        detail: portion
                          ? `${portionDisplay({ label: portion.label, grams: portion.grams })}${
                              macros?.proteinG != null
                                ? ` · ${formatAmount(macros.proteinG)} g de proteína`
                                : ' · sin proteína'
                            }`
                          : 'Sin porción',
                        onOpen: () => openFromCommon(item),
                        chevron: true,
                      }
                    })}
                  />
                  <p className="mt-2 text-sm font-semibold text-muted">
                    Datos:{' '}
                    <a
                      href={ARGENFOODS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-azul-ink underline"
                    >
                      ARGENFOODS
                    </a>
                    , Universidad Nacional de Luján.
                  </p>
                </section>

                <button
                  type="button"
                  className="flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border-[1.5px] border-azul-ink bg-card px-3 font-semibold"
                  onClick={() =>
                    navigate(MEAL_ROUTES.recetaNueva, {
                      state: { presetName: query.trim(), fromAdd: true, eatenOn, mealType },
                    })
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <AppIcon name="book-open" /> Armar una receta nueva
                  </span>
                  <AppIcon name="chevron-right" />
                </button>
              </>
            )}

            {offStatus === 'loading' ? (
              <section>
                <h2 className="mb-2 inline-flex items-center gap-2 text-sm font-bold">
                  <AppIcon name="box-open" /> Productos envasados
                </h2>
                <div className="h-2.5 animate-pulse rounded-full bg-azul-claro" />
                <p className="mt-2 text-sm font-semibold text-muted">Buscando en productos envasados…</p>
              </section>
            ) : null}

            {offStatus === 'error' ? (
              <section className="rounded-2xl border-2 border-azul-ink bg-card p-3">
                <p className="text-sm font-semibold">
                  No pudimos buscar en productos envasados. Lo de la lista de todos los días sí está.
                </p>
                <Button className="mt-2" variant="alt" onClick={() => void searchOff()}>
                  Probar de nuevo
                </Button>
              </section>
            ) : null}

            {offStatus === 'done' ? (
              <section>
                <h2 className="mb-1 inline-flex items-center gap-2 text-sm font-bold">
                  <AppIcon name="box-open" /> Productos envasados
                </h2>
                {offProducts.length === 0 ? (
                  <p className="mb-2 text-sm font-semibold text-muted">
                    Tampoco en productos envasados. Probá con menos palabras, por ejemplo «
                    {query.trim().split(/\s+/)[0]}».
                  </p>
                ) : null}
                <FoodList
                  inactive={inactive}
                  items={offProducts.map((product) => {
                    const meta = offRowMeta(product)
                    return {
                      key: product.code,
                      name: product.name,
                      brand: product.brand,
                      detail: meta.detail,
                      onOpen: () => openFromOff(product),
                      chevron: true,
                    }
                  })}
                />
                <p className="mt-2 text-sm font-semibold text-muted">{OFF_ATTR}</p>
              </section>
            ) : null}

            {localEmpty && offStatus === 'done' && offProducts.length === 0 ? (
              <div className="flex flex-col gap-2 pb-2">
                <Button
                  variant="alt"
                  onClick={() =>
                    navigate(MEAL_ROUTES.recetaNueva, {
                      state: { presetName: query.trim(), fromAdd: true, eatenOn, mealType },
                    })
                  }
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    <AppIcon name="book-open" /> Armar una receta nueva
                  </span>
                </Button>
                <Button variant="alt" onClick={() => setManualOpen(true)}>
                  Cargarlo a mano
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {searching && !localEmpty && online && offStatus !== 'loading' && offStatus !== 'done' ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-crema px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <Button onClick={() => void searchOff()} disabled={inactive}>
            <span className="inline-flex items-center justify-center gap-2">
              <AppIcon name="box-open" /> Buscar «{query.trim()}» en productos envasados
            </span>
          </Button>
        </div>
      ) : null}

      {added.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-crema px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <p className="mb-2 text-sm font-semibold">
            <b>En el {MEAL_LABEL[mealType].toLowerCase()}:</b> {addedSummaryNames(added.map((item) => item.name))}
          </p>
          <Button onClick={() => navigate('/comidas')}>Listo</Button>
        </div>
      ) : null}

      {toast ? (
        <Toast onUndo={toast.undo} onDone={() => setToast(null)}>
          {toast.message}
        </Toast>
      ) : null}

      <Sheet open={mealPickerOpen} title="Se suma a" onClose={() => setMealPickerOpen(false)}>
        <ul>
          {MEAL_TYPES.map((type) => (
            <li key={type}>
              <button
                type="button"
                onClick={() => {
                  setMealType(type)
                  setMealPickerOpen(false)
                }}
                className={`mb-2 flex h-14 w-full items-center gap-3 rounded-2xl px-3 ${
                  type === mealType ? 'bg-azul-claro' : 'bg-card'
                }`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-card">
                  <AppIcon name={MEAL_ICON[type]} />
                </span>
                <span className="flex-1 text-left font-display text-lg font-semibold">{MEAL_LABEL[type]}</span>
                {type === mealType ? <AppIcon name="check" className="text-mostaza-ink" /> : null}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      {draft ? (
        <MealPortionSheet
          open
          mode={sheetMode}
          mealType={mealType}
          draft={draft}
          onClose={() => setDraft(null)}
          onSave={saveDraft}
          onRemoveFromSaved={
            sheetMode === 'saved'
              ? async () => {
                  const match = saved.find((item) => item.name.toLocaleLowerCase('es') === draft.name.toLocaleLowerCase('es'))
                  if (match) {
                    await deleteSavedFood(match.id)
                    setSaved((current) => current.filter((item) => item.id !== match.id))
                  }
                  setDraft(null)
                  setToast({ message: `Quitaste ${draft.name} de tus alimentos.` })
                }
              : undefined
          }
        />
      ) : null}

      {recipeDraft ? (
        <RecipePortionSheet
          open
          mode="add"
          mealType={mealType}
          draft={recipeDraft}
          initialQty={recipeQty}
          onClose={() => setRecipeDraft(null)}
          onSave={async (qty, macros) => {
            const meal = await createMeal({
              ownerId: profile!.id,
              eatenOn,
              mealType,
              name: recipeDraft.name.trim().slice(0, 80),
              proteinG: macros.proteinG,
              carbsG: macros.carbsG,
              fatG: macros.fatG,
              kcal: macros.kcal,
              portionLabel: 'porción',
              portionQty: qty,
              portionGrams: null,
              foodSource: 'recipe',
              foodRef: recipeDraft.recipeId,
              brand: null,
            })
            setAdded((current) => [...current, meal])
            setRecipeDraft(null)
            setQuery('')
            setToast({
              message: `Sumaste ${formatRecipePortionsLabel(qty)} de ${meal.name}.`,
              undo: async () => {
                await deleteMeal(meal.id)
                setAdded((current) => current.filter((item) => item.id !== meal.id))
              },
            })
          }}
        />
      ) : null}

      <ManualSheet
        open={manualOpen}
        mealType={mealType}
        initialName={query.trim()}
        onClose={() => setManualOpen(false)}
        onSave={async (next, saveInMine) => {
          await saveDraft(next, saveInMine)
          setManualOpen(false)
        }}
      />

      <BarcodeScannerFlow
        open={scanOpen}
        online={online}
        onClose={() => setScanOpen(false)}
        onProduct={(product) => openFromOff(product)}
        onSearchByName={() => {
          window.setTimeout(() => searchRef.current?.focus(), 50)
        }}
        onManual={() => setManualOpen(true)}
        onNewRecipe={() =>
          navigate(MEAL_ROUTES.recetaNueva, {
            state: { fromAdd: true, eatenOn, mealType },
          })
        }
      />
    </div>
  )
}

async function deleteSavedFoodByNameSafe(ownerId: string, name: string) {
  const { deleteSavedFoodByName } = await import('../lib/api.ts')
  await deleteSavedFoodByName(ownerId, name)
}

function FoodList({
  items,
  inactive,
  bordered = true,
}: {
  inactive: boolean
  bordered?: boolean
  items: Array<{
    key: string
    name: string
    detail: string
    brand?: string | null
    favorite?: boolean
    onToggleFavorite?: () => void
    onOpen: () => void
    onQuick?: () => void
    chevron?: boolean
  }>
}) {
  if (items.length === 0) return null
  return (
    <ul className={bordered ? 'divide-y divide-dashed divide-line' : 'divide-y divide-dashed divide-line'}>
      {items.map((item) => (
        <li key={item.key} className="flex min-h-[52px] items-center gap-1 py-2">
          <button
            type="button"
            disabled={inactive}
            aria-disabled={inactive}
            onClick={item.onOpen}
            className="min-w-0 flex-1 text-left disabled:pointer-events-none"
          >
            <span className={`block font-display text-lg font-semibold ${inactive ? 'text-gris' : ''}`}>{item.name}</span>
            {item.brand ? <span className="block text-sm font-semibold text-muted">{item.brand}</span> : null}
            <span className="block text-sm font-semibold text-muted">{item.detail}</span>
          </button>
          {item.onToggleFavorite ? (
            <button
              type="button"
              aria-label={item.favorite ? `Quitar ${item.name} de favoritos` : `Fijar ${item.name} en favoritos`}
              disabled={inactive}
              onClick={item.onToggleFavorite}
              className="grid h-11 w-11 place-items-center disabled:opacity-50"
            >
              <AppIcon
                name={item.favorite ? 'star' : 'star-outline'}
                className={item.favorite ? 'text-mostaza-ink' : 'text-gris'}
              />
            </button>
          ) : null}
          {item.onQuick ? (
            <button
              type="button"
              aria-label={`Sumar ${item.name}`}
              disabled={inactive}
              onClick={item.onQuick}
              className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-azul-ink bg-card disabled:border-dashed disabled:opacity-50"
            >
              <AppIcon name="plus" />
            </button>
          ) : item.chevron ? (
            <AppIcon name="chevron-right" className="text-muted" />
          ) : null}
        </li>
      ))}
    </ul>
  )
}

function ManualSheet({
  open,
  mealType,
  initialName,
  onClose,
  onSave,
}: {
  open: boolean
  mealType: MealType
  initialName: string
  onClose: () => void
  onSave: (draft: PortionDraft, saveInMine: boolean) => Promise<void>
}) {
  const [name, setName] = useState(initialName)
  const [portion, setPortion] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')
  const [saveInMine, setSaveInMine] = useState(false)
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState('')

  useEffect(() => {
    if (!open) return
    setName(initialName)
    setPortion('')
    setProtein('')
    setCarbs('')
    setFat('')
    setSaveInMine(false)
    setFormError('')
  }, [open, initialName])

  async function save() {
    const trimmed = name.trim()
    if (!trimmed) {
      setFormError('Poné un nombre.')
      return
    }
    const proteinG = protein.trim() ? parseMacro(protein) : null
    const carbsG = carbs.trim() ? parseMacro(carbs) : null
    const fatG = fat.trim() ? parseMacro(fat) : null
    if ((protein.trim() && proteinG == null) || (carbs.trim() && carbsG == null) || (fat.trim() && fatG == null)) {
      setFormError('Los números tienen que ser 0 o más.')
      return
    }
    setPending(true)
    try {
      const kcal =
        proteinG != null && carbsG != null && fatG != null ? roundMacro(4 * proteinG + 4 * carbsG + 9 * fatG) : null
      await onSave(
        {
          name: trimmed.slice(0, 80),
          proteinG,
          carbsG,
          fatG,
          kcal,
          portionLabel: portion.trim() || 'porción',
          portionQty: 1,
          portionGrams: null,
          foodSource: 'manual',
          foodRef: null,
          brand: null,
          originLabel: 'A mano',
          attribution: null,
          portions: [],
          per100: null,
          savedInMine: saveInMine,
        },
        saveInMine,
      )
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo agregar.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Sheet
      open={open}
      title="A mano"
      onClose={onClose}
      footer={
        <Button disabled={pending} onClick={() => void save()}>
          Agregar al {MEAL_LABEL[mealType].toLowerCase()}
        </Button>
      }
    >
      <label className="mb-3 block text-sm font-bold">
        <span className="mb-1 block text-muted">Nombre</span>
        <input value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />
      </label>
      <label className="mb-3 block text-sm font-bold">
        <span className="mb-1 block text-muted">¿Cuánto comiste? (opcional)</span>
        <input value={portion} onChange={(event) => setPortion(event.target.value)} className={inputClass} />
      </label>
      <p className="mb-2 text-sm font-bold text-muted">Si sabés los números (opcional)</p>
      <div className="mb-2 grid grid-cols-3 gap-2">
        <label className="text-sm font-bold">
          Proteína
          <input value={protein} onChange={(e) => setProtein(e.target.value)} inputMode="decimal" className={`${inputClass} mt-1`} />
        </label>
        <label className="text-sm font-bold">
          Hidratos
          <input value={carbs} onChange={(e) => setCarbs(e.target.value)} inputMode="decimal" className={`${inputClass} mt-1`} />
        </label>
        <label className="text-sm font-bold">
          Grasas
          <input value={fat} onChange={(e) => setFat(e.target.value)} inputMode="decimal" className={`${inputClass} mt-1`} />
        </label>
      </div>
      <p className="mb-3 text-sm font-semibold text-muted">
        Están en la tabla del paquete o de la receta. Si no los sabés, igual queda anotado.
      </p>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
        <span className="text-base font-semibold">Guardar en mis alimentos</span>
        <Chip active={saveInMine} onClick={() => setSaveInMine((current) => !current)}>
          {saveInMine ? 'Sí' : 'No'}
        </Chip>
      </div>
      {formError ? <p className="text-sm font-bold text-tinta">{formError}</p> : null}
    </Sheet>
  )
}
