// Customisable dashboards: tabs the DM names, each a grid of cards to arrange and resize.

/** The dashboards the app brings; the DM's own are "tab-<id>" */
export const DASHBOARD_BOARDS = ['table', 'prep'] as const
/** The classic start page, a tab like the others but without cards */
export const OVERVIEW_TAB = 'overview'
export const isOwnBoard = (v: unknown): v is string => typeof v === 'string' && /^tab-[a-z0-9]{1,24}$/.test(v)
export const isBoardKey = (v: unknown): v is string => (DASHBOARD_BOARDS as readonly unknown[]).includes(v) || isOwnBoard(v)

export interface DashboardTab {
  id: string
  /** null = the app's own name for it (translated) */
  name: string | null
  icon: string
  color: string | null
}

export const TAB_ICONS = [
  'mdi-dice-d20', 'mdi-notebook-edit-outline', 'mdi-account-group', 'mdi-account-star', 'mdi-map', 'mdi-book-open-variant', 'mdi-sword-cross', 'mdi-script-text',
  'mdi-ferry', 'mdi-castle', 'mdi-shopping', 'mdi-music', 'mdi-star-four-points', 'mdi-weather-night', 'mdi-earth', 'mdi-view-dashboard-outline',
] as const
export const TAB_COLORS = ['#e5704b', '#d19a2a', '#3fa777', '#2fa8b5', '#4f8fe0', '#b07cd8', '#d56a9c', '#8b98a5'] as const

export const BUILT_IN_TABS: DashboardTab[] = [
  { id: 'table', name: null, icon: 'mdi-dice-d20', color: '#e5704b' },
  { id: 'prep', name: null, icon: 'mdi-notebook-edit-outline', color: '#4f8fe0' },
  { id: OVERVIEW_TAB, name: null, icon: 'mdi-view-dashboard-outline', color: null },
]
export const MAX_TABS = 20

/** Saved tabs made safe; there's always at least one */
export function cleanTabs(value: unknown): DashboardTab[] {
  if (!Array.isArray(value)) return BUILT_IN_TABS.map(t => ({ ...t }))
  const seen = new Set<string>()
  const tabs = value.flatMap((v): DashboardTab[] => {
    const t = v as Partial<DashboardTab> | null
    if (!t || !(isBoardKey(t.id) || t.id === OVERVIEW_TAB) || seen.has(t.id!)) return []
    seen.add(t.id!)
    const name = typeof t.name === 'string' ? t.name.trim().slice(0, 40) || null : null
    return [{
      id: t.id!,
      name,
      icon: typeof t.icon === 'string' && /^mdi-[a-z0-9-]{1,60}$/.test(t.icon) ? t.icon : 'mdi-view-dashboard-outline',
      color: typeof t.color === 'string' && /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : null,
    }]
  }).slice(0, MAX_TABS)
  return tabs.length ? tabs : BUILT_IN_TABS.map(t => ({ ...t }))
}

export const CARD_TYPES = [
  'search', 'party', 'sessionNpcs', 'nextSession', 'reputation', 'map',
  'pinned', 'clocks', 'openRoles', 'scratchpad', 'recap', 'calendar', 'music', 'todos', 'rollTables', 'reference', 'entry',
] as const
export type CardType = typeof CARD_TYPES[number]

export const CARD_ICONS: Record<CardType, string> = {
  search: 'mdi-magnify',
  party: 'mdi-account-group',
  sessionNpcs: 'mdi-account-star',
  nextSession: 'mdi-calendar-star',
  reputation: 'mdi-scale-balance',
  map: 'mdi-map',
  pinned: 'mdi-pin',
  clocks: 'mdi-clock-outline',
  openRoles: 'mdi-account-box-multiple',
  scratchpad: 'mdi-note-edit-outline',
  recap: 'mdi-book-open-page-variant',
  calendar: 'mdi-calendar',
  music: 'mdi-spotify',
  todos: 'mdi-checkbox-marked-outline',
  rollTables: 'mdi-dice-multiple',
  reference: 'mdi-book-open-variant',
  entry: 'mdi-card-account-details-outline',
}

/** Cards that show what fits and open the rest in the side panel */
export const CARDS_WITH_MORE: readonly CardType[] = ['party', 'sessionNpcs', 'nextSession', 'reputation', 'pinned', 'clocks', 'openRoles', 'recap', 'todos', 'rollTables', 'entry']

/** One colour per kind of card: people, story, world, tools */
const PEOPLE = '#e5704b'
const STORY = '#4f8fe0'
const WORLD = '#3fa777'
const TOOLS = '#d19a2a'
export const CARD_COLORS: Record<CardType, string> = {
  search: TOOLS, scratchpad: TOOLS, todos: TOOLS, rollTables: TOOLS, reference: TOOLS, music: TOOLS,
  party: PEOPLE, sessionNpcs: PEOPLE, openRoles: PEOPLE, reputation: PEOPLE,
  nextSession: STORY, clocks: STORY, recap: STORY,
  map: WORLD, calendar: WORLD, pinned: WORLD, entry: WORLD,
}

/**
 * The grid: 48 narrow columns and 12px rows, so a card can be nearly any size.
 * Before version 2 it was 12 columns and 72px steps; those layouts are scaled up.
 */
export const GRID_COLS = 48
export const GRID_ROW = 12
const OLD_X = 4
const OLD_Y = 6

const size = (w: number, h: number) => ({ w: w * OLD_X, h: h * OLD_Y })
/** Size a card gets when added */
export const CARD_SIZES: Record<CardType, { w: number, h: number }> = {
  search: size(12, 1),
  party: size(4, 5),
  sessionNpcs: size(4, 5),
  nextSession: size(4, 5),
  reputation: size(4, 5),
  map: size(8, 7),
  pinned: size(4, 4),
  clocks: size(4, 6),
  openRoles: size(4, 5),
  scratchpad: size(4, 4),
  recap: size(4, 4),
  calendar: size(4, 3),
  music: size(4, 4),
  todos: size(4, 5),
  rollTables: size(4, 6),
  reference: size(4, 8),
  entry: size(4, 4),
}

export interface DashboardCard {
  i: string
  type: CardType
  x: number
  y: number
  w: number
  h: number
  /** Locked: can't be moved or resized, and nothing pushes it (the grid's own word for it) */
  static?: boolean
  /** Per-card settings (which map, scratchpad text …) */
  config?: Record<string, unknown>
}

/** Positions here are in twelfths and 72px steps, which is easier to read */
function card(i: string, type: CardType, x: number, y: number, w?: number, h?: number): DashboardCard {
  return { i, type, x: x * OLD_X, y: y * OLD_Y, w: w ? w * OLD_X : CARD_SIZES[type].w, h: h ? h * OLD_Y : CARD_SIZES[type].h }
}

/** What the app's dashboards start with (rearrange freely) */
export const DEFAULT_LAYOUTS: Record<string, DashboardCard[]> = {
  table: [
    card('search', 'search', 0, 0),
    card('npcs', 'sessionNpcs', 0, 1),
    card('next', 'nextSession', 4, 1, 8),
    card('map', 'map', 0, 6),
    card('music', 'music', 8, 6),
  ],
  prep: [
    card('next', 'nextSession', 0, 0),
    card('roles', 'openRoles', 4, 0),
    card('rep', 'reputation', 8, 0),
    card('clocks', 'clocks', 0, 5),
    card('recap', 'recap', 4, 5),
    card('pinned', 'pinned', 8, 5),
    card('pad', 'scratchpad', 4, 9),
    card('todos', 'todos', 0, 11),
    card('calendar', 'calendar', 8, 9),
  ],
}

/** Starting points for a new tab; everything on them can be moved or removed */
export const TAB_PRESETS = {
  blank: { icon: 'mdi-star-four-points', color: '#8b98a5', cards: [] },
  players: { icon: 'mdi-account-star', color: '#e5704b', cards: [card('party', 'party', 0, 0, 4, 8), card('rep', 'reputation', 4, 0, 4, 8), card('pad', 'scratchpad', 8, 0, 4, 8)] },
  npcs: { icon: 'mdi-account-group', color: '#d19a2a', cards: [card('npcs', 'sessionNpcs', 0, 0, 4, 8), card('pinned', 'pinned', 4, 0, 4, 8), card('roles', 'openRoles', 8, 0, 4, 8)] },
  maps: { icon: 'mdi-map', color: '#3fa777', cards: [card('map', 'map', 0, 0, 12, 9)] },
  reference: { icon: 'mdi-book-open-variant', color: '#4f8fe0', cards: [card('ref', 'reference', 0, 0, 6, 9), card('tables', 'rollTables', 6, 0, 6, 9)] },
} satisfies Record<string, { icon: string, color: string, cards: DashboardCard[] }>
export type TabPreset = keyof typeof TAB_PRESETS

/** Around the map inside its card: the gap between cards, the border and the title bar */
const MAP_EDGE = { x: 14, y: 50 }
/** Columns a map card needs to have its map's shape, without reaching into the card on its right */
export function mapCardWidth(card: DashboardCard, cards: DashboardCard[], aspect: number, boardWidth: number): number {
  const right = cards
    .filter(o => o.i !== card.i && o.x >= card.x + card.w && o.y < card.y + card.h && o.y + o.h > card.y)
    .reduce((m, o) => Math.min(m, o.x), GRID_COLS)
  const want = Math.round(((card.h * GRID_ROW - MAP_EDGE.y) * aspect + MAP_EDGE.x) / (boardWidth / GRID_COLS))
  return Math.min(right - card.x, Math.max(10, want))
}

const overlap = (a: Pick<DashboardCard, 'x' | 'y' | 'w' | 'h'>, b: DashboardCard) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** A card let go on top of a locked one: the closest place that's free, or null if it's fine where it is */
export function besideLocked(cards: DashboardCard[], card: DashboardCard): { x: number, y: number } | null {
  const others = cards.filter(c => c.i !== card.i)
  if (!others.some(c => c.static && overlap(card, c))) return null
  const { w, h } = card
  const xs = [card.x, ...others.flatMap(c => [c.x - w, c.x + c.w])].filter(x => x >= 0 && x + w <= GRID_COLS)
  const ys = [card.y, ...others.flatMap(c => [c.y - h, c.y + c.h])].filter(y => y >= 0)
  const far = (p: { x: number, y: number }) => Math.abs(p.x - card.x) * 2 + Math.abs(p.y - card.y)
  return xs.flatMap(x => ys.map(y => ({ x, y })))
    .filter(p => !others.some(c => overlap({ ...p, w, h }, c)))
    .sort((a, b) => far(a) - far(b))[0] ?? null
}

/** A card pulled wider or taller into a locked one stops at its edge */
export function stopAtLocked(cards: DashboardCard[], card: DashboardCard): { w: number, h: number } {
  let { w, h } = card
  for (const c of cards) {
    if (c.i === card.i || !c.static || !overlap({ ...card, w, h }, c)) continue
    const side = c.x - card.x
    const under = c.y - card.y
    if (side > 0 && (under <= 0 || side / w >= under / h)) w = side
    else if (under > 0) h = under
  }
  return { w, h }
}

/** Where a new card goes without moving any other: the first gap beside or under a card, or below them all */
export function freeSpot(cards: DashboardCard[], w: number, h: number): { x: number, y: number } {
  const free = (x: number, y: number) => x + w <= GRID_COLS && !cards.some(c => overlap({ x, y, w, h }, c))
  const xs = [...new Set([0, ...cards.map(c => c.x), ...cards.map(c => c.x + c.w)])].sort((a, b) => a - b)
  const ys = [...new Set([0, ...cards.map(c => c.y), ...cards.map(c => c.y + c.h)])].sort((a, b) => a - b)
  for (const y of ys) {
    for (const x of xs) if (free(x, y)) return { x, y }
  }
  return { x: 0, y: cards.reduce((m, c) => Math.max(m, c.y + c.h), 0) }
}

/** One entry (person, place, item …) or one written page, as a card of its own */
export type EntryCardConfig = { entry: string, id: number, name: string } | { document: number, /** Whose page it is */ id: number, name: string }
/** The board with that card added in the first gap; the same board when it's on there already */
export function withEntryCard(cards: DashboardCard[], config: EntryCardConfig): DashboardCard[] {
  const same = (c: DashboardCard) => c.type === 'entry' && ('document' in config ? c.config?.document === config.document : !c.config?.document && c.config?.id === config.id)
  if (cards.some(same)) return cards
  let n = 1
  while (cards.some(c => c.i === `entry${n}`)) n++
  const { w, h } = CARD_SIZES.entry
  return [...cards, { i: `entry${n}`, type: 'entry', ...freeSpot(cards, w, h), w, h, config: { ...config } }]
}

/** A layout made safe (unknown cards dropped, numbers clamped) */
export function cleanLayout(value: unknown): DashboardCard[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  // "This session's questline" was a card of its own; the run sheet shows the same by quest
  let hasRunSheet = value.some(v => v?.type === 'nextSession')
  return value.flatMap((v) => {
    let c = v as Partial<DashboardCard>
    if ((c?.type as string) === 'sessionQuests' && !hasRunSheet) {
      hasRunSheet = true
      c = { ...c, type: 'nextSession', config: { view: 'byQuest' } }
    }
    if (!c || typeof c.i !== 'string' || seen.has(c.i) || !(CARD_TYPES as readonly unknown[]).includes(c.type)) return []
    seen.add(c.i)
    const n = (x: unknown, min: number, max: number, d: number) => (Number.isFinite(Number(x)) ? Math.min(max, Math.max(min, Math.round(Number(x)))) : d)
    return [{
      i: c.i,
      type: c.type as CardType,
      x: n(c.x, 0, GRID_COLS - 1, 0),
      y: n(c.y, 0, 3000, 0),
      w: n(c.w, 4, GRID_COLS, 16),
      h: n(c.h, 3, 200, 24),
      ...(c.static === true ? { static: true } : {}),
      ...(c.config && typeof c.config === 'object' ? { config: c.config } : {}),
    }]
  })
}

/** What's in the database: { v: 2, cards } now; a plain list is from before the fine grid */
export function readLayout(saved: unknown): DashboardCard[] {
  if (Array.isArray(saved)) {
    return cleanLayout(saved.map((c: DashboardCard) => (c && typeof c === 'object' ? { ...c, x: c.x * OLD_X, y: c.y * OLD_Y, w: c.w * OLD_X, h: c.h * OLD_Y } : c)))
  }
  return cleanLayout((saved as { cards?: unknown } | null)?.cards)
}
