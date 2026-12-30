// The sidebar order the DM can arrange: nav entries by key, foldable sections
// ("section:<id>" or "section:<id>:<own name>") and dividers ("divider:<id>").
// The dashboard always stays on top and isn't part of it.

export const NAV_KEYS = [
  'search', 'story', 'quests', 'npcs', 'roster', 'locations', 'items', 'factions', 'lore', 'players', 'sessions',
  'gameTable', 'encounters', 'monsters', 'rollTables', 'calendar', 'maps', 'music', 'groups', 'notes', 'tonight', 'rules', 'books', 'champions', 'songs', 'stream', 'playerBoard', 'library',
] as const
export type NavKey = typeof NAV_KEYS[number]

/** A nav entry key, a section heading or a divider */
export type NavLayoutEntry = NavKey | `divider:${string}` | `section:${string}`

/** The three areas the sidebar starts with: at the table, homework, the world's encyclopedia */
export const NAV_SECTIONS = ['play', 'prep', 'wiki'] as const
export type NavSectionKey = typeof NAV_SECTIONS[number]
export const NAV_SECTION_ITEMS: Record<NavSectionKey, NavKey[]> = {
  play: ['tonight', 'encounters', 'players', 'maps', 'calendar', 'rollTables', 'rules', 'gameTable', 'playerBoard', 'stream', 'music'],
  prep: ['story', 'champions', 'books', 'quests', 'sessions', 'roster', 'notes'],
  wiki: ['npcs', 'locations', 'factions', 'items', 'monsters', 'lore', 'library', 'songs', 'groups'],
}

export const DEFAULT_NAV_LAYOUT: NavLayoutEntry[] = [
  'search',
  ...NAV_SECTIONS.flatMap((s): NavLayoutEntry[] => [`section:${s}`, ...NAV_SECTION_ITEMS[s]]),
]

export const MAX_NAV_DIVIDERS = 20
export const MAX_NAV_SECTIONS = 12
export const MAX_SECTION_NAME = 30

export const isNavDivider = (entry: string): entry is `divider:${string}` => /^divider:[\w-]{1,40}$/.test(entry)
export const isNavSection = (entry: string): entry is `section:${string}` => entry.startsWith('section:') && !!parseNavSection(entry)

/** "section:play:My name" → its id and the DM's own name (null = the built-in one) */
export function parseNavSection(entry: string): { id: string, name: string | null } | null {
  const m = entry.match(/^section:([\w-]{1,40})(?::(.+))?$/)
  if (!m) return null
  return { id: m[1]!, name: m[2]?.trim().slice(0, MAX_SECTION_NAME) || null }
}
export function navSectionEntry(id: string, name?: string | null): `section:${string}` {
  const own = name?.replace(/\s+/g, ' ').trim().slice(0, MAX_SECTION_NAME)
  return own ? `section:${id}:${own}` : `section:${id}`
}

/**
 * A saved layout made safe: unknown/duplicate entries go, too many dividers go,
 * entries missing from it are added to the section they belong to - nothing can get lost.
 */
export function normalizeNavLayout(value: unknown): NavLayoutEntry[] {
  const seen = new Set<string>()
  const result: NavLayoutEntry[] = []
  let dividers = 0
  let sections = 0
  for (const entry of Array.isArray(value) ? value : []) {
    if (typeof entry !== 'string') continue
    const section = entry.startsWith('section:') ? parseNavSection(entry) : null
    const id = section ? `section:${section.id}` : entry
    if (seen.has(id)) continue
    if (section) {
      if (++sections > MAX_NAV_SECTIONS) continue
      seen.add(id)
      result.push(navSectionEntry(section.id, section.name))
      continue
    }
    if (isNavDivider(entry)) {
      if (++dividers > MAX_NAV_DIVIDERS) continue
    }
    else if (!(NAV_KEYS as readonly string[]).includes(entry)) continue
    seen.add(id)
    result.push(entry as NavLayoutEntry)
  }
  if (!result.length) return [...DEFAULT_NAV_LAYOUT]
  for (const key of NAV_KEYS) {
    if (seen.has(key)) continue
    const home = NAV_SECTIONS.find(s => NAV_SECTION_ITEMS[s].includes(key))
    const at = home ? result.findIndex(e => parseNavSection(e)?.id === home) : -1
    if (at < 0) result.push(key)
    else {
      // The end of its section, or the top when that's its place
      let end = at + 1
      if (NAV_SECTION_ITEMS[home!][0] === key) {
        result.splice(end, 0, key)
        continue
      }
      while (end < result.length && !isNavSection(result[end]!)) end++
      result.splice(end, 0, key)
    }
  }
  return result
}

/** An order saved before there were sections: into the three sections, each in the DM's own order */
export function sectionNavLayout(old: unknown): NavLayoutEntry[] {
  const order = (Array.isArray(old) ? old : []).filter((e): e is NavKey => (NAV_KEYS as readonly unknown[]).includes(e))
  if (!order.length) return [...DEFAULT_NAV_LAYOUT]
  return normalizeNavLayout([
    'search',
    ...NAV_SECTIONS.flatMap(s => [`section:${s}`, ...order.filter(k => NAV_SECTION_ITEMS[s].includes(k))]),
  ])
}

/** What's in the settings: { v: 2, layout } now, a plain list before sections */
export function readNavLayout(saved: unknown): NavLayoutEntry[] {
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) return normalizeNavLayout((saved as { layout?: unknown }).layout)
  return sectionNavLayout(saved)
}
