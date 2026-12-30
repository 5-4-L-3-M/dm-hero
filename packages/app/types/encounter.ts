export const ENCOUNTER_STATUSES = ['setup', 'initiative', 'active', 'finished'] as const
export type EncounterStatus = (typeof ENCOUNTER_STATUSES)[number]

export interface Encounter {
  id: number
  campaign_id: number
  session_id: number | null
  name: string
  status: EncounterStatus
  round: number
  current_turn_index: number
  created_at: string
  updated_at: string
  finished_at: string | null
  deleted_at: string | null
  /** The combat sticky notepad (markdown) */
  notepad?: string | null
  /** The running log of the fight, newest last */
  combat_log?: CombatLogEntry[]
  /** Guided combat: step-by-step turns */
  guided?: number | boolean
  _participantCount?: number
  /** In the list: who is in it, strongest first; the same creature once, with how many */
  faces?: EncounterFace[]
  /** In the list: how hard it is for the party; null when it can't be told */
  danger?: import('./encounter-budget').Danger | null
  /** In the list: enemies without XP or CR, so not counted in `danger` */
  unknown_strength?: number
}

export interface EncounterFace {
  key: string
  name: string
  image: string | null
  side: CombatSide
  player: boolean
  count: number
  xp: number
}

export type EffectDurationType = 'infinite' | 'rounds' | 'concentration'

export interface EncounterEffect {
  id: number
  participant_id: number
  name: string
  icon: string | null
  duration_type: EffectDurationType
  duration_rounds: number | null
  remaining_rounds: number | null
  /** Timer stopped: doesn't count down */
  paused?: number | boolean
  /** Whose concentration keeps this up: ends when they lose it */
  source_participant_id?: number | null
  note?: string | null
}

/** 'world' = the World Turn (always last), 'lair' = lair actions (initiative 20) */
export type ParticipantKind = 'normal' | 'world' | 'lair'
/** downed = at 0 HP rolling death saves, stable = at 0 HP not rolling, absent = not in the fight */
export const COMBAT_STATUSES = ['active', 'downed', 'stable', 'dead', 'absent'] as const
export type CombatStatus = (typeof COMBAT_STATUSES)[number]

export interface CombatLogEntry {
  id: string
  round: number
  actor: string
  text: string
  /** action | spell | hit | miss | damage | heal | condition | note */
  kind: string
}

export type CombatSide = 'ally' | 'enemy' | 'neutral'
export const SIDE_COLORS: Record<CombatSide, string> = { ally: '#43A047', enemy: '#E53935', neutral: '#9E9E9E' }
/** The side to show: what you marked, a note that starts with "Ally" or "Civilian", or players = ally, library monsters = enemy */
export function sideOf(p: { side?: CombatSide | null, entity_type?: string, kind?: string, notes?: string | null }): CombatSide | null {
  if (p.side) return p.side
  const said = p.notes?.match(/^\s*(ally|enemy|civilian|neutral|bystander)\b/i)?.[1]?.toLowerCase()
  if (said) return said === 'ally' || said === 'enemy' ? said : 'neutral'
  if (p.kind && p.kind !== 'normal') return null
  if (p.entity_type === 'Player') return 'ally'
  if (p.entity_type === 'Monster') return 'enemy'
  return null
}

export interface DeathSaves {
  successes: number
  failures: number
}

/** Legendary / boss tools */
export interface BossState {
  /** Legendary actions per round, and how many are spent */
  actions_max: number
  actions_used: number
  /** Legendary resistances per day, and how many are spent */
  resist_max: number
  resist_used: number
  /** Adds a Lair turn on initiative 20 */
  lair: boolean
  phases: string[]
  phase: number
}

export interface EncounterParticipant {
  id: number
  encounter_id: number
  /** null for library monsters */
  entity_id: number | null
  monster_id?: number | null
  /** The monster's stat block, or the NPC's own */
  /** The shape a champion is in; falls_back = at 0 HP they're themselves again */
  form?: { id: number, name: string, kept_hp: number | null, falls_back?: boolean } | null
  /** Only sent: damage past 0 */
  over?: number
  statblock?: import('./statblock').StatBlock | null
  display_name: string
  duplicate_index: number
  initiative: number | null
  current_hp: number
  max_hp: number
  temp_hp: number
  sort_order: number
  is_ko: boolean
  notes: string | null
  kind?: ParticipantKind
  combat_status?: CombatStatus
  in_reserve?: number | boolean
  death_saves?: DeathSaves | null
  boss?: BossState | null
  /** What they're concentrating on (null = not concentrating) */
  concentration?: string | null
  /** Marked side; null = default (players ally, library monsters enemy) */
  side?: CombatSide | null
  turn_state?: TurnState | null
  resources?: CombatResources | null
  entity_type?: string
  entity_image?: string | null
  effects?: EncounterEffect[]
}

export interface EncounterWithParticipants extends Encounter {
  participants: EncounterParticipant[]
}

/** What a combatant has used this turn */
export interface TurnState {
  action: boolean
  bonus: boolean
  reaction: boolean
  /** feet moved */
  moved: number
  /** extra attacks left from Multiattack / Extra Attack */
  attacks_left: number
}

/** Spell slots by level and limited uses by feature name, for this fight */
export interface CombatResources {
  slots: Record<string, { max: number, used: number }>
  uses: Record<string, { max: number, used: number }>
}
