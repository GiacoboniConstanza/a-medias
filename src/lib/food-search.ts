/**
 * Búsqueda tolerante del módulo Comidas: tildes, ñ/n, espacios y sinónimos AR.
 * Helper puro, sin dependencias externas ni migraciones.
 */

/** Grupos de apodos / grafías equivalentes (se normalizan al usar). */
export const FOOD_SYNONYM_GROUPS: readonly (readonly string[])[] = [
  ['muzza', 'muza', 'mozzarella', 'muzzarella', 'mozarella'],
  ['milanga', 'mila', 'milanesa'],
  ['sanguche', 'sanguchito', 'sandwich', 'sándwich'],
  ['chori', 'choripan', 'choripán', 'chorizo'],
  ['empa', 'empanada'],
  ['yogurt', 'yogur'],
  ['bife', 'churrasco'],
  ['fideos', 'fideo', 'pasta', 'tallarines'],
  ['choclo', 'maiz', 'maíz'],
  ['zapallo', 'calabaza'],
  ['palta', 'aguacate'],
  ['papa', 'patata'],
  ['hamburguesa', 'paty', 'burger', 'burguer'],
  ['pan lactal', 'pan'],
  ['bolognesa', 'boloñesa', 'bolonesa'],
  ['napolitana', 'napo'],
  ['ñoquis', 'noquis'],
] as const

export function normalizeSearch(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** ¿El término aparece como palabra o prefijo de palabra? (evita «pan» dentro de «empanada»). */
export function termInHaystack(haystack: string, needle: string): boolean {
  if (!needle) return true
  if (!haystack) return false
  if (needle.includes(' ')) return haystack.includes(needle)
  const re = new RegExp(`(?:^|\\s)${escapeRegex(needle)}`, 'u')
  return re.test(haystack)
}

function normalizedGroups(): string[][] {
  return FOOD_SYNONYM_GROUPS.map((group) => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const raw of group) {
      const n = normalizeSearch(raw)
      if (!n || seen.has(n)) continue
      seen.add(n)
      out.push(n)
    }
    return out
  })
}

/**
 * Expande la consulta con sinónimos del mismo grupo.
 * - Coincide el query completo con un apodo («muzza», «pan lactal»).
 * - O un token exacto («mila» en «mila al horno»).
 */
export function expandSearchTerms(query: string): string[] {
  const q = normalizeSearch(query)
  if (!q) return []

  const terms = new Set<string>([q])
  const groups = normalizedGroups()

  for (const group of groups) {
    if (group.includes(q)) {
      for (const synonym of group) terms.add(synonym)
    }
  }

  const tokens = q.split(' ')
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    for (const group of groups) {
      if (!group.includes(token)) continue
      for (const synonym of group) {
        terms.add(synonym)
        const replaced = [...tokens]
        replaced[i] = synonym
        terms.add(replaced.join(' '))
      }
    }
  }

  return [...terms]
}

export function matchesSearch(name: string, query: string): boolean {
  const q = normalizeSearch(query)
  if (!q) return true
  const haystack = normalizeSearch(name)
  return expandSearchTerms(query).some((term) => termInHaystack(haystack, term))
}

/** Filtra una lista por nombre con la misma regla que la UI. */
export function filterByFoodSearch<T extends { name: string }>(
  items: readonly T[],
  query: string,
): T[] {
  const q = normalizeSearch(query)
  if (!q) return [...items]
  return items.filter((item) => matchesSearch(item.name, query))
}
