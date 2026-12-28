// Champions and gods: where each champion stands with their god, the ways they
// could reach what they're after, who the gods have a hold on, and songs.
// Shared by server and client.

export interface God {
  id: number
  name: string
  /** What they are the god of, in a few words */
  domain: string
  /** What they are after, in the DM's words */
  wants: string
  color: string
  /** A drawing from the game-icons set, used until a symbol of its own is added */
  icon: string
  image_url: string | null
  /** The entry that tells about this god */
  entity_id: number | null
  entity_name: string | null
  entity_type: string | null
  sort_order: number
}

/** How loudly a god may speak: not at all, a sign, a dream, a voice */
export const LOUD = ['quiet', 'sign', 'dream', 'voice'] as const
export const LOUD_ICONS = ['mdi-minus', 'mdi-bird', 'mdi-weather-night', 'mdi-account-voice'] as const

/** `id` stays the same when steps are moved, so clues keep to their step */
export interface PathStep {
  id: number
  name: string
  loud: number
  /** What this step is for, and the ways it could be resolved */
  why?: string
  ends?: string
}
export interface ChampionPath {
  player_id: number
  god_id: number | null
  /** The champion doesn't know who it is yet */
  covered: boolean
  /** Named by the DM; the last one is being a champion again */
  steps: PathStep[]
  /** How many steps are done: they're working on the one after */
  at: number
}

export const WAY_KINDS = ['person', 'place', 'record', 'sign', 'dream', 'roll'] as const
export type WayKind = typeof WAY_KINDS[number]
export const WAY_LOOKS: Record<WayKind, { icon: string, color: string }> = {
  person: { icon: 'mdi-account', color: '#2fa8b5' },
  place: { icon: 'mdi-map-marker', color: '#3fa777' },
  record: { icon: 'mdi-script-text', color: '#d19a2a' },
  sign: { icon: 'mdi-bird', color: '#4f8fe0' },
  dream: { icon: 'mdi-weather-night', color: '#9575cd' },
  roll: { icon: 'mdi-dice-d20', color: '#e5704b' },
}
export const WAY_STATES = ['open', 'hinted', 'used', 'closed'] as const
export type WayState = typeof WAY_STATES[number]
export const WAY_STATE_ICONS: Record<WayState, string> = {
  open: 'mdi-circle-outline', hinted: 'mdi-circle-half-full', used: 'mdi-check-circle', closed: 'mdi-close-circle-outline',
}
/** A clue. The texts and links after `step` are only there once filled in. */
export interface Way {
  /** Stays the same when clues are moved or rewritten */
  id: number
  kind: WayKind
  text: string
  state: WayState
  entity_id: number | null
  /** The step it helps with; null = any time */
  step: number | null
  /** Why it matters, what it gives away, and anything else */
  why?: string
  tells?: string
  notes?: string
  /** Where it can be found */
  place_id?: number | null
  /** Entries and scenes it has to do with */
  links?: number[]
  beats?: number[]
}
export interface Goal {
  id: number
  player_id: number
  title: string
  /** Why it matters and how it ties to their god; the ways it could end */
  why: string
  ends: string
  done: boolean
  ways: Way[]
  sort_order: number
}

/** A god's hold on a place, a person or anything else: 1 a touch, 2 firm, 3 theirs */
export interface GodHold { god_id: number, entity_id: number, strength: number, secret: boolean }
/** How thin the veil is at a place: 0 whole … 3 torn */
export interface Veil { entity_id: number, thin: number }
export const VEIL_MAX = 3

export interface Song { id: number, title: string, words: string, link: string | null, entity_ids: number[], sort_order: number }

export interface ChampionData { gods: God[], paths: ChampionPath[], goals: Goal[], holds: GodHold[], veils: Veil[], songs: Song[] }

const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
const clamp = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0))
const rows = (v: unknown) => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object') as Array<Record<string, unknown>>

const count = (v: unknown) => (Number(v) > 0 ? Math.round(Number(v)) : null)
export function cleanSteps(v: unknown): PathStep[] {
  const list = rows(v).slice(0, 12)
  const used = new Set<number>()
  let next = Math.max(0, ...list.map(s => count(s.id) ?? 0))
  return list.map((s) => {
    const own = count(s.id)
    const id = own && !used.has(own) ? own : ++next
    used.add(id)
    return { id, name: text(s.name, 60), loud: clamp(s.loud, 3), ...filled(s, ['why', 'ends']) }
  })
}
/** The long texts that have something in them */
function filled(row: Record<string, unknown>, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map(k => [k, text(row[k], 20000)]).filter(([, v]) => v))
}
const ids = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map(count))].filter(n => n !== null).slice(0, 30)
export function cleanWays(v: unknown): Way[] {
  const list = rows(v).filter(w => text(w.text, 400) || count(w.entity_id)).slice(0, 40)
  const used = new Set<number>()
  let next = Math.max(0, ...list.map(w => count(w.id) ?? 0))
  return list.map((w) => {
    const own = count(w.id)
    const id = own && !used.has(own) ? own : ++next
    used.add(id)
    const [links, beats, place] = [ids(w.links), ids(w.beats), count(w.place_id)]
    return {
      id,
      kind: WAY_KINDS.find(k => k === w.kind) ?? 'person',
      text: text(w.text, 400),
      state: WAY_STATES.find(s => s === w.state) ?? 'open',
      entity_id: count(w.entity_id),
      step: count(w.step),
      ...filled(w, ['why', 'tells', 'notes']),
      ...(place ? { place_id: place } : {}),
      ...(links.length ? { links } : {}),
      ...(beats.length ? { beats } : {}),
    }
  })
}
/** A list sent back without the long texts (an older connector) must not lose them: what a row leaves out stays as it was */
export function keepUnsent<T extends { id: number }>(sent: unknown, saved: T[], same: (a: Record<string, unknown>, b: T) => boolean = () => false): Array<Record<string, unknown>> {
  return rows(sent).map((r) => {
    const old = saved.find(o => (r.id ? o.id === Number(r.id) : same(r, o)))
    return old ? { ...old, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) } : r
  })
}
/** Only web addresses: the link is opened as it is */
export function cleanLink(v: unknown): string | null {
  const link = text(v, 500)
  return /^https?:\/\/\S+$/i.test(link) ? link : null
}

/** The veil here: the place's own, or the nearest one around it that has been set */
export function veilAt(id: number | null | undefined, veils: Veil[], parents: Map<number, number | null>): number {
  const seen = new Set<number>()
  for (let at = id ?? null; at && !seen.has(at); at = parents.get(at) ?? null) {
    seen.add(at)
    const own = veils.find(v => v.entity_id === at)
    if (own) return own.thin
  }
  return 0
}

/** How loud the god may be now: what the step they're on allows, one more where the veil is thin (2 or 3) */
export function loudness(path: Pick<ChampionPath, 'steps' | 'at'>, thin: number): number {
  const step = path.steps[Math.min(path.at, path.steps.length - 1)]?.loud ?? 0
  return Math.min(LOUD.length - 1, step + (thin >= 2 ? 1 : 0))
}

/** The hold that shows first: the strongest, an open one before a secret one */
export const strongest = (holds: GodHold[]): GodHold | null => [...holds].sort((a, b) => b.strength - a.strength || Number(a.secret) - Number(b.secret))[0] ?? null
