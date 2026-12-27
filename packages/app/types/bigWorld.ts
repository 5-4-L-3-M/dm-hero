// Big world: boards the DM adds, truth cards, canon marks, open decisions and
// what was made up at the table. Shared by server and client.

import type { ChampionData } from './champions'

/** idea = brainstormed, not true yet; canon = true; locked = true, and only the DM may change it */
export const MARKS = ['idea', 'canon', 'locked'] as const
export type Mark = typeof MARKS[number]
export const MARK_TARGETS = ['entity', 'beat', 'cluster', 'truth'] as const
export type MarkTarget = typeof MARK_TARGETS[number]
export const MARK_LOOKS: Record<Mark, { icon: string, color: string }> = {
  idea: { icon: 'mdi-circle-outline', color: '#8a8f98' },
  canon: { icon: 'mdi-check-circle', color: '#3fa777' },
  locked: { icon: 'mdi-lock', color: '#d19a2a' },
}
export interface MarkRow { target: MarkTarget, target_id: number, state: Mark, source: string | null, updated_at: string }

export const CARD_STATES = ['open', 'taken', 'done'] as const
export type CardState = typeof CARD_STATES[number]
export interface Board { id: number, name: string, icon: string, color: string, for_players: boolean, sort_order: number, cards: BoardCard[] }
export interface BoardCard {
  id: number
  board_id: number
  title: string
  body: string
  reward: string | null
  state: CardState
  entity_id: number | null
  entity_name: string | null
  entity_type: string | null
  /** Its own picture, instead of the entry's */
  image: string | null
  /** What shows: its own, else the entry's */
  image_url: string | null
  sort_order: number
}

/** Someone who knows part of it: an entry, or just a name */
export interface TruthKnower { entity_id: number | null, name: string, what: string }
/** A way in: a clue out there, found or not, maybe in a scene */
export interface TruthClue { text: string, found: boolean, beat_id: number | null }
export interface Truth {
  id: number
  title: string
  /** What's really going on, in a few lines */
  truth: string
  /** What people believe instead */
  cover: string
  /** Clues found before the reveal has been earned */
  needed: number
  revealed: boolean
  knows: TruthKnower[]
  clues: TruthClue[]
  /** How close each champion is: player id → 0..3 */
  near: Record<number, number>
  /** Entries it's about */
  entity_ids: number[]
  sort_order: number
}

export const DECISION_STATES = ['open', 'later', 'done'] as const
export type DecisionState = typeof DECISION_STATES[number]
export interface Decision {
  id: number
  question: string
  options: string[]
  answer: string | null
  state: DecisionState
  entity_id: number | null
  entity_name: string | null
  entity_type: string | null
  created_at: string
}

/** new = made up at the table; changed = differs from the notes; clash = contradicts something */
export const HARVEST_KINDS = ['new', 'changed', 'clash'] as const
export type HarvestKind = typeof HARVEST_KINDS[number]
export const HARVEST_STATES = ['new', 'kept', 'tossed'] as const
export type HarvestState = typeof HARVEST_STATES[number]
export interface HarvestItem {
  id: number
  session_id: number | null
  session_number: number | null
  text: string
  kind: HarvestKind
  state: HarvestState
  entity_id: number | null
  entity_name: string | null
  entity_type: string | null
}

/** A hub: a place the party can spend a whole session in, with its map, house rules, people and everywhere inside it */
export interface WorldBook {
  id: number
  name: string
  color: string | null
  rules: string
  home_id: number | null
  home_name: string | null
  image_url: string | null
  map_id: number | null
  map_name: string | null
  map_image: string | null
  location_ids: number[]
  /** Everywhere inside it; `listed` = has people on the roster */
  places: Array<{ id: number, name: string, image_url: string | null, type: string | null, listed: boolean }>
  /** Factions on its roster */
  faction_ids: number[]
  /** People on its roster */
  npc_ids: number[]
  open_roles: number
}

/** A thread belongs to a book when it's set there, or most of its scenes with a place are */
export function clusterInBook(c: { location_id: number | null }, beats: Array<{ location_id: number | null }>, book: Pick<WorldBook, 'location_ids'>): boolean {
  if (c.location_id) return book.location_ids.includes(c.location_id)
  const placed = beats.filter(b => b.location_id)
  return placed.length > 0 && placed.filter(b => book.location_ids.includes(b.location_id!)).length * 2 >= placed.length
}

export interface BigWorld extends ChampionData { boards: Board[], books: WorldBook[], truths: Truth[], marks: MarkRow[], decisions: Decision[], harvest: HarvestItem[] }

const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
const idOf = (v: unknown) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null)
const rows = (v: unknown) => (Array.isArray(v) ? v : []) as Array<Record<string, unknown>>

export const cleanKnows = (v: unknown): TruthKnower[] => rows(v)
  .map(k => ({ entity_id: idOf(k?.entity_id), name: text(k?.name, 120), what: text(k?.what, 500) }))
  .filter(k => k.entity_id || k.name || k.what).slice(0, 60)
export const cleanClues = (v: unknown): TruthClue[] => rows(v)
  .map(c => (typeof c === 'string' ? { text: text(c, 500), found: false, beat_id: null } : { text: text(c?.text, 500), found: !!c?.found, beat_id: idOf(c?.beat_id) }))
  .filter(c => c.text || c.beat_id).slice(0, 60)
export function cleanNear(v: unknown): Record<number, number> {
  const out: Record<number, number> = {}
  for (const [k, n] of Object.entries((v ?? {}) as Record<string, unknown>)) {
    const id = idOf(k)
    const near = Math.max(0, Math.min(3, Math.round(Number(n) || 0)))
    if (id && near) out[id] = near
  }
  return out
}
export const cleanIds = (v: unknown): number[] => [...new Set((Array.isArray(v) ? v : []).map(idOf).filter((x): x is number => !!x))]

const found = (t: Pick<Truth, 'clues'>) => t.clues.filter(c => c.found).length
/** Ripe: enough ways in have been found, so the reveal has been earned */
export const isRipe = (t: Pick<Truth, 'clues' | 'needed' | 'revealed'>) => !t.revealed && t.needed > 0 && found(t) >= t.needed

export interface RevealWarning { id: number, title: string, left: number, ripe: boolean }
/**
 * Secrets a scene could give away: it holds one of their clues. `left` is how
 * many more must be found before the reveal has been earned (this one counted).
 */
export function revealWarnings(beatId: number, truths: Truth[]): RevealWarning[] {
  return truths
    .filter(t => !t.revealed && t.clues.some(c => c.beat_id === beatId && !c.found))
    .map(t => ({ id: t.id, title: t.title, left: Math.max(0, t.needed - found(t) - 1), ripe: isRipe(t) }))
}
