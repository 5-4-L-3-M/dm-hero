// Reputation: how NPCs, factions and places feel about the party.
// Points are hidden — the DM logs what happened (a preset), the bar shows a word.

export type RepSubjectType = 'NPC' | 'Faction' | 'Location'
/** rep = how they feel; notoriety = how wanted the party is (places, cools down) */
export type RepKind = 'rep' | 'notoriety'

export interface RepPreset {
  key: string
  delta: number
}
/** The eight buttons; labels and examples live in i18n (reputation.presets.<key>) */
export const REP_PRESETS: RepPreset[] = [
  { key: 'small', delta: 1 },
  { key: 'help', delta: 3 },
  { key: 'big', delta: 5 },
  { key: 'life', delta: 10 },
  { key: 'rude', delta: -1 },
  { key: 'trouble', delta: -3 },
  { key: 'betrayal', delta: -5 },
  { key: 'unforgivable', delta: -10 },
]
/** Crimes raise notoriety with a place's guard */
export const NOTORIETY_PRESETS: RepPreset[] = [
  { key: 'petty', delta: 1 },
  { key: 'crime', delta: 2 },
  { key: 'serious', delta: 3 },
  { key: 'outrage', delta: 5 },
]

export interface RepTier {
  key: string
  /** lowest points for this tier (inclusive) */
  min: number
  color: string
}
export const NPC_TIERS: RepTier[] = [
  { key: 'hostile', min: -Infinity, color: 'red' },
  { key: 'unfriendly', min: -7, color: 'orange' },
  { key: 'indifferent', min: -2, color: 'grey' },
  { key: 'friendly', min: 3, color: 'light-green' },
  { key: 'allied', min: 8, color: 'green' },
]
export const GROUP_TIERS: RepTier[] = [
  { key: 'hated', min: -Infinity, color: 'red' },
  { key: 'disliked', min: -19, color: 'orange' },
  { key: 'neutral', min: -3, color: 'grey' },
  { key: 'liked', min: 4, color: 'light-green' },
  { key: 'honored', min: 15, color: 'green' },
  { key: 'revered', min: 30, color: 'teal' },
]
export const NOTORIETY_TIERS: RepTier[] = [
  { key: 'unknown', min: -Infinity, color: 'grey' },
  { key: 'noticed', min: 1, color: 'amber' },
  { key: 'suspected', min: 3, color: 'orange' },
  { key: 'wanted', min: 6, color: 'deep-orange' },
  { key: 'hunted', min: 10, color: 'red' },
]

export function tiersFor(type: RepSubjectType, kind: RepKind = 'rep'): RepTier[] {
  if (kind === 'notoriety') return NOTORIETY_TIERS
  return type === 'NPC' ? NPC_TIERS : GROUP_TIERS
}
export function tierOf(points: number, type: RepSubjectType, kind: RepKind = 'rep'): RepTier {
  const tiers = tiersFor(type, kind)
  return [...tiers].reverse().find(t => points >= t.min) ?? tiers[0]!
}
/** Bar range shown (points beyond it just fill the bar) */
export function barRange(type: RepSubjectType, kind: RepKind = 'rep'): number {
  if (kind === 'notoriety') return 12
  return type === 'NPC' ? 10 : 30
}

/** Shop prices follow how a place feels about the party (percent change) */
export const PRICE_BY_TIER: Record<string, number> = {
  hated: 50, disliked: 20, neutral: 0, liked: -10, honored: -20, revered: -30,
  hostile: 50, unfriendly: 20, indifferent: 0, friendly: -10, allied: -20,
}

export interface RepTrack {
  subject_id: number
  subject_type: RepSubjectType
  subject_name: string
  /** 0 = the whole party, else a Player entity id (a split-off sub-tracker) */
  player_id: number
  player_name: string | null
  kind: RepKind
  points: number
  tier: string
  last_change: string | null
  /** What it was about, the last time it moved */
  last_reason?: string | null
  last_preset?: string | null
}

export type RepSide = 'good' | 'bad' | 'none'
/** The colour of a tier before the theme's tone; null = the plain text colour */
export const REP_COLORS: Record<string, string | null> = { 'red': '#dd5a52', 'orange': '#e2963c', 'deep-orange': '#dd6b3f', 'amber': '#d9a93a', 'light-green': '#78c257', 'green': '#36b597', 'teal': '#36b597', 'grey': null }

export interface RepStanding {
  points: number
  tier: RepTier
  side: RepSide
  /** Neutral about the party, but not about this champion */
  with: string | null
}
/**
 * Where someone stands: with one champion, or (player 0) with everybody. Then the
 * party's own bar counts, and if that says nothing, the strongest feeling about one of them.
 */
export function standingOf(tracks: RepTrack[], type: RepSubjectType, playerId = 0): RepStanding {
  const rep = tracks.filter(t => t.kind === 'rep')
  const make = (points: number, name: string | null = null): RepStanding => {
    const tier = tierOf(points, type)
    return { points, tier, side: tier.color === 'grey' ? 'none' : points > 0 ? 'good' : 'bad', with: name }
  }
  const own = make(rep.find(t => t.player_id === playerId)?.points ?? 0)
  if (playerId || own.side !== 'none') return own
  const strongest = rep.filter(t => t.player_id).sort((a, b) => Math.abs(b.points) - Math.abs(a.points))[0]
  const theirs = strongest ? make(strongest.points, strongest.player_name) : own
  return theirs.side === 'none' ? own : theirs
}

export interface RepEvent {
  id: number
  subject_id: number
  subject_name: string
  player_id: number
  player_name: string | null
  kind: RepKind
  delta: number
  reason: string | null
  preset: string | null
  session_id: number | null
  session_label: string | null
  /** set when this change rippled from another one */
  source_event_id: number | null
  created_at: string
}

/** A suggested knock-on change ("Shopkeeps +2 because Rosalind +5") */
export interface RepRipple {
  subject_id: number
  subject_type: RepSubjectType
  subject_name: string
  delta: number
  why: 'faction' | 'settlement' | 'ally' | 'rival'
}

export interface Reputation {
  tracks: RepTrack[]
  /** NPCs the party has met (for the People list even before any change) */
  met: Array<{ id: number, name: string }>
}

/** Half (rounded away from zero, at least 1) — how much a ripple carries */
export function rippleShare(delta: number, divisor: number): number {
  const v = Math.round(Math.abs(delta) / divisor)
  return Math.sign(delta) * Math.max(1, v)
}
