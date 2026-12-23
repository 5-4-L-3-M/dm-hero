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
  /** Champion → sessions played since they last had a scene (null = none logged) */
  candles: Record<number, number | null>
  /** Places with a map pin / with something for sale */
  pinned: number[]
  stocked: number[]
}

export interface TonightSeed { kind: TonightKind, side: boolean, config: TonightConfig, collapsed?: boolean }
export const TONIGHT_SEED: TonightSeed[] = [
  { kind: 'champions', side: false, config: {} },
  { kind: 'scenes', side: false, config: { name: 'order', role: 'order' } },
  { kind: 'scenes', side: false, config: { name: 'maybe', role: 'maybe' } },
  { kind: 'scenes', side: false, config: { name: 'ideas', role: 'ideas' }, collapsed: true },
  { kind: 'text', side: true, config: { name: 'before' } },
  { kind: 'decisions', side: true, config: {} },
  { kind: 'notyet', side: true, config: {} },
  { kind: 'people', side: true, config: {} },
  { kind: 'text', side: true, config: { name: 'town' } },
  { kind: 'clocks', side: true, config: {} },
  { kind: 'harvest', side: true, config: {} },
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

/** A candle's height: full right after a moment, one step down per session without */
export const CANDLE_STEPS = 4
export function candleLeft(since: number | null | undefined): number {
  return since == null ? 0 : Math.max(0, CANDLE_STEPS - since)
}
