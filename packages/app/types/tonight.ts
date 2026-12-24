import type { LinkedEntity, StoryBeat } from './story'

// The Tonight page: boxes the DM can write in, rename, colour, move and remove.
// Some fill themselves from the next-session list; every one keeps its own text.

export const TONIGHT_KINDS = ['text', 'champions', 'scenes', 'people', 'places', 'notyet', 'ready', 'clocks', 'rulings', 'decisions', 'harvest'] as const
export type TonightKind = typeof TONIGHT_KINDS[number]

/** What a scene list collects by itself: the plan, "if they go" places, loose ideas */
export const SCENE_ROLES = ['order', 'maybe', 'ideas'] as const
export type SceneRole = typeof SCENE_ROLES[number]

export interface TonightConfig {
  /** Which built-in name the box shows until it's renamed */
  name?: string
  role?: SceneRole
  /** Ready board: the DM's own columns, ticked by hand */
  checks?: string[]
  ticks?: Record<string, number[]>
  /** Moved by hand, "place:person": true = really there, false = only connected */
  here?: Record<string, boolean>
}

export interface TonightBlock {
  id: number
  kind: TonightKind
  /** null = the built-in name */
  title: string | null
  body: string
  color: string | null
  config: TonightConfig
  collapsed: boolean
  /** The narrow column on the right */
  side: boolean
  sort_order: number
}

export interface TonightData {
  blocks: TonightBlock[]
  /** Champion → number of the last session with a scene of theirs (null = none logged) */
  lastScene: Record<number, number | null>
  /** Who is set to be where */
  whereabouts: Record<number, number>
  /** Places with a map pin / with something for sale */
  pinned: number[]
  stocked: number[]
}

export interface TonightSeed { kind: TonightKind, side: boolean, config: TonightConfig, collapsed?: boolean }
export const TONIGHT_SEED: TonightSeed[] = [
  { kind: 'champions', side: false, config: {} },
  { kind: 'scenes', side: false, config: { name: 'order', role: 'order' } },
  { kind: 'scenes', side: false, config: { name: 'maybe', role: 'maybe' } },
  { kind: 'text', side: true, config: { name: 'before' } },
  { kind: 'decisions', side: true, config: {} },
  { kind: 'notyet', side: true, config: {} },
  { kind: 'text', side: true, config: { name: 'town' } },
  { kind: 'scenes', side: true, config: { name: 'ideas', role: 'ideas' }, collapsed: true },
  { kind: 'clocks', side: true, config: {} },
  { kind: 'harvest', side: true, config: {}, collapsed: true },
  { kind: 'ready', side: true, config: { checks: ['Token'] }, collapsed: true },
]

export function cleanTonightConfig(value: unknown): TonightConfig {
  const c = (value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as TonightConfig
  const out: TonightConfig = {}
  if (typeof c.name === 'string' && /^\w{1,20}$/.test(c.name)) out.name = c.name
  if ((SCENE_ROLES as readonly unknown[]).includes(c.role)) out.role = c.role
  if (Array.isArray(c.checks)) out.checks = [...new Set(c.checks.map(x => String(x).trim().slice(0, 20)).filter(Boolean))].slice(0, 8)
  if (c.ticks && typeof c.ticks === 'object') {
    out.ticks = Object.fromEntries(Object.entries(c.ticks).filter(([k, v]) => out.checks?.includes(k) && Array.isArray(v)).map(([k, v]) => [k, [...new Set((v as unknown[]).map(Number).filter(n => Number.isInteger(n) && n > 0))]]))
  }
  if (c.here && typeof c.here === 'object') out.here = Object.fromEntries(Object.entries(c.here).filter(([k, v]) => /^\d+:\d+$/.test(k) && typeof v === 'boolean').slice(0, 1000))
  return out
}

/** Where a scene goes until it's moved by hand: "(if they go)" and "(optional)" wait, ideas are loose ends */
export function sceneRole(beat: { title: string, status: string }): SceneRole {
  if (/\((?:only )?(?:if|optional|maybe|wenn|falls)\b/i.test(beat.title) || /^\s*(?:if|optional|maybe)\b/i.test(beat.title)) return 'maybe'
  return beat.status === 'idea' ? 'ideas' : 'order'
}

/** Which box each scene shows in; a scene list that's gone or never made falls back to the first one */
export function sceneBlockOf(beat: { title: string, status: string, tonight_block_id?: number | null }, blocks: TonightBlock[]): number | null {
  const lists = blocks.filter(b => b.kind === 'scenes')
  if (!lists.length) return null
  if (beat.tonight_block_id && lists.some(b => b.id === beat.tonight_block_id)) return beat.tonight_block_id
  const role = sceneRole(beat)
  return (lists.find(b => b.config.role === role) ?? lists.find(b => b.config.role === 'order') ?? lists[0]!).id
}

/** One place the party may walk into tonight, and who they'd find */
export interface TonightPlace {
  key: string
  /** null = a scene that isn't tied to a place */
  placeId: number | null
  /** Others on the list are inside it: this card is the rest of it */
  around: boolean
  scenes: StoryBeat[]
  /** Really there */
  there: LinkedEntity[]
  /** Part of what happens, but not there, or nobody has said */
  connected: LinkedEntity[]
  /** Champions linked to a scene here, never guessed from its story */
  champions: { who: LinkedEntity, scenes: StoryBeat[] }[]
}

/**
 * Tonight's scenes as places. People stand where they're set to be, when that's
 * inside the scene's place; being linked to a scene alone doesn't put them there.
 */
export function tonightPlaces(scenes: StoryBeat[], know: { whereabouts: Record<number, number>, parentOf: (id: number) => number | null, here?: Record<string, boolean> }): TonightPlace[] {
  const cards = new Map<string, TonightPlace>()
  const card = (placeId: number | null, beat: StoryBeat) => {
    const key = placeId ? `p${placeId}` : `b${beat.id}`
    let c = cards.get(key)
    if (!c) cards.set(key, c = { key, placeId, around: false, scenes: [], there: [], connected: [], champions: [] })
    return c
  }
  const inside = (id: number, outer: number) => {
    const seen = new Set<number>()
    for (let at: number | null = id; at && !seen.has(at); at = know.parentOf(at)) {
      if (at === outer) return true
      seen.add(at)
    }
    return false
  }
  const put = (list: LinkedEntity[], e: LinkedEntity) => !list.some(x => x.id === e.id) && list.push(e)

  const everyone = new Map<number, LinkedEntity>()
  for (const beat of scenes) {
    const people = beat.entities.filter(e => e.type === 'NPC')
    const loc = beat.location_id
    const away: LinkedEntity[] = []
    // The rooms come before the house they're in
    for (const e of people) {
      everyone.set(e.id, e)
      const at = know.whereabouts[e.id]
      if (loc && at && inside(at, loc)) {
        const c = card(at, beat)
        put(c.there, e)
        if (at !== loc && !c.scenes.includes(beat)) c.scenes.push(beat)
      }
      else away.push(e)
    }
    const main = card(loc, beat)
    if (!main.scenes.includes(beat)) main.scenes.push(beat)
    for (const e of away) put(main.connected, e)
    for (const e of beat.entities.filter(e => e.type === 'Player')) {
      const c = main.champions.find(c => c.who.id === e.id)
      if (c) c.scenes.push(beat)
      else main.champions.push({ who: e, scenes: [beat] })
    }
  }

  const list = [...cards.values()]
  // The DM's own word wins
  for (const [key, on] of Object.entries(know.here ?? {})) {
    const [placeId, id] = key.split(':').map(Number) as [number, number]
    const c = cards.get(`p${placeId}`)
    const e = everyone.get(id)
    if (!c || !e) continue
    const linked = c.there.some(x => x.id === id) || c.connected.some(x => x.id === id)
    c.there = c.there.filter(x => x.id !== id)
    c.connected = c.connected.filter(x => x.id !== id)
    if (on) {
      // Nobody is in two places at once
      for (const other of list) other.there = other.there.filter(x => x.id !== id)
      c.there.push(e)
    }
    else if (linked) c.connected.push(e)
  }
  for (const c of list) {
    c.connected = c.connected.filter(e => !c.there.some(x => x.id === e.id))
    c.around = !!c.placeId && list.some(o => o !== c && o.placeId && inside(o.placeId, c.placeId!))
  }
  return list
}

/** The closest place that holds all of these (the town for its inn and its market) */
export function sharedPlace(ids: number[], parentOf: (id: number) => number | null): number | null {
  const chain = (id: number) => {
    const out: number[] = []
    for (let at: number | null = id; at && !out.includes(at); at = parentOf(at)) out.push(at)
    return out
  }
  const [first, ...rest] = ids.map(chain)
  return first?.find(id => rest.every(c => c.includes(id))) ?? null
}
