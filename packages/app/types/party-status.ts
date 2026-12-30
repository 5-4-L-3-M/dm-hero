import type { CombatResources, CombatStatus } from './encounter'
import type { Companion } from './companion'
import type { LoadWarning } from './inventory'
import type { PlayerForm } from './player-form'

export const MAX_INSPIRATION = 2
export const cleanInspiration = (v: unknown) => Math.min(MAX_INSPIRATION, Math.max(0, Math.round(Number(v) || 0)))

/** A PC's HP, conditions and resources right now: from the running fight, or between fights */
export interface PartyStatusEntry {
  id: number
  name: string
  image_url: string | null
  /** From the player sheet; null = not filled in */
  max_hp: number | null
  current_hp: number | null
  temp_hp: number
  /** From the player sheet; follows the armor they have on */
  ac: number | null
  /** Other shapes they can take; the one that's `on` is what they are now, and its bar is the HP above */
  forms: PlayerForm[]
  /** 0 to MAX_INSPIRATION */
  inspiration: number
  /** Left out of the party strip on stream; a fight's turn order still shows them */
  off_stream: boolean
  /** Condition keys from types/combat-conditions.ts */
  conditions: string[]
  /** Spell slots and limited uses */
  resources: CombatResources
  /** What they carry; `warning` is set when it is close to or over a limit */
  load: { carried: number, capacity: number | null, warning: LoadWarning | null }
  /** Who is at their side; `out` ones are shown */
  companions: Companion[]
  /** Set while they're in the running fight: changes go to both places */
  fight: { encounter_id: number, participant_id: number, combat_status: CombatStatus } | null
}

/** What can be changed from the party bar; fields left out stay as they are */
export interface PartyStatusPatch {
  current_hp?: number | null
  temp_hp?: number | null
  inspiration?: number
  off_stream?: boolean
  conditions?: string[]
  resources?: CombatResources
  /** Damage past 0: what's left of it after a form's bar ran out */
  over?: number
}

/** Damage (negative) eats temp HP first; healing stops at max */
export function applyHpChange(s: Pick<PartyStatusEntry, 'max_hp' | 'current_hp' | 'temp_hp'>, by: number): { current_hp: number, temp_hp: number } | null {
  if (!s.max_hp) return null
  const hp = s.current_hp ?? s.max_hp
  if (by >= 0) return { current_hp: Math.min(s.max_hp, hp + by), temp_hp: s.temp_hp }
  const fromTemp = Math.min(s.temp_hp, -by)
  return { current_hp: Math.max(0, hp - (-by - fromTemp)), temp_hp: s.temp_hp - fromTemp }
}

export type HpInput = { kind: 'change', by: number } | { kind: 'set', to: number } | { kind: 'full' }

/** What was typed into an HP box: "-6" damage, "+4" healing, "36" sets it, "full" */
export function parseHpInput(text: string): HpInput | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, '').replace(/[–−]/g, '-')
  if (t === 'full' || t === 'max') return { kind: 'full' }
  if (/^[+-]\d{1,4}$/.test(t)) return { kind: 'change', by: Number(t) }
  if (/^\d{1,4}$/.test(t)) return { kind: 'set', to: Number(t) }
  return null
}

/** The new HP after what was typed (null = nothing to do) */
export function hpAfter(s: Pick<PartyStatusEntry, 'max_hp' | 'current_hp' | 'temp_hp'>, input: HpInput): { current_hp: number, temp_hp: number } | null {
  if (!s.max_hp) return null
  if (input.kind === 'full') return { current_hp: s.max_hp, temp_hp: s.temp_hp }
  if (input.kind === 'set') return { current_hp: Math.min(s.max_hp, input.to), temp_hp: s.temp_hp }
  return applyHpChange(s, input.by)
}

/** "henry -6", "moros full", "lyra 30": the PC (by first letters of any name part) and the HP change */
export function parseHpCommand<T extends { name: string }>(text: string, party: T[]): { pc: T, input: HpInput } | null {
  const m = text.trim().match(/^(.+?)\s+([+\-–−]?\s*\d{1,4}|full|max)$/i)
  if (!m) return null
  const input = parseHpInput(m[2]!)
  if (!input) return null
  const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036F]/g, '')
  const who = plain(m[1]!)
  const hits = party.filter(p => plain(p.name) === who || plain(p.name).startsWith(who) || plain(p.name).split(/\s+/).some(w => w.startsWith(who)))
  // Two people fit: better to do nothing than hurt the wrong one
  return hits.length === 1 ? { pc: hits[0]!, input } : null
}
