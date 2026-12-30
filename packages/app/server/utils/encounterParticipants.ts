import type Database from 'better-sqlite3'
import { activeForm, formBlock } from './playerForms'
import { getPartyStatus, isTestRun, partyResources } from './partyStatus'
import { getNpcBlock } from './monsters'
import { sheetBonuses } from '../../types/sheet'
import type { StatBlock } from '../../types/statblock'

const parseJson = <T>(v: unknown): T | null => {
  if (typeof v !== 'string' || !v) return null
  try {
    return JSON.parse(v) as T
  }
  catch {
    return null
  }
}

const SAVE_NAMES: Record<string, string> = { str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' }
const fmt = (n: number) => (n >= 0 ? `+${n}` : String(n))

/**
 * A stat block made from a player's profile stats (the stat template values),
 * for players who don't have a stat block of their own.
 */
export function blockFromStats(valuesJson: string | null): StatBlock | null {
  const v = parseJson<Record<string, unknown>>(valuesJson)
  if (!v) return null
  const score = (k: string): number | null => {
    const x = v[k]
    if (x && typeof x === 'object' && 'value' in x) return Number((x as { value: unknown }).value) || null
    return typeof x === 'number' ? x : null
  }
  const plain = (k: string): number | null => (typeof v[k] === 'number' ? v[k] as number : (v[k] != null && v[k] !== '' && !Number.isNaN(Number(v[k])) ? Number(v[k]) : null))
  const hp = v.hp && typeof v.hp === 'object' ? Number((v.hp as { max?: unknown }).max) || null : plain('hp')
  const bonuses = sheetBonuses(v, null)
  const saves = Object.keys(SAVE_NAMES).flatMap(a => (bonuses[`save_${a}`] ? [`${SAVE_NAMES[a]} ${fmt(bonuses[`save_${a}`]!.value)}`] : [])).join(', ')
  const speed = plain('speed')
  const block: StatBlock = {
    ac: plain('ac'),
    hp,
    speed: speed != null ? `${speed} ft.` : (typeof v.speed === 'string' ? v.speed : null),
    str: score('str'),
    dex: score('dex'),
    con: score('con'),
    int: score('int'),
    wis: score('wis'),
    cha: score('cha'),
    saves: saves || null,
    traits: [],
    actions: [],
  }
  const dc = plain('spell_save_dc') ?? plain('spell_dc')
  if (dc != null) block.spell_dc = dc
  const atk = plain('spell_attack')
  if (atk != null) block.spell_attack = atk
  return block
}

/** Spell save DC / spell attack: from the block's own fields, or read out of its text ("save DC 15", "spell attack +7") */
export function withSpellNumbers(block: StatBlock | null): StatBlock | null {
  if (!block) return block
  if (block.spell_dc != null && block.spell_attack != null) return block
  const text = [...(block.traits ?? []), ...(block.actions ?? [])].map(f => `${f.name} ${f.text}`).join('\n')
  const spelly = text.split('\n').filter(l => /spell/i.test(l)).join('\n')
  if (block.spell_dc == null) {
    const m = spelly.match(/save\s*DC\s*(\d+)/i) ?? spelly.match(/DC\s*(\d+)/i)
    if (m) block.spell_dc = Number(m[1])
  }
  if (block.spell_attack == null) {
    const m = spelly.match(/spell attack\s*([+-]\s?\d+)/i) ?? spelly.match(/([+-]\s?\d+)\s*to hit with spell/i)
      ?? spelly.match(/DC\s*\d+\s*,\s*([+-]\s?\d+)\s*to hit/i)
    if (m) block.spell_attack = Number(m[1]!.replace(/\s/g, ''))
  }
  return block
}

/**
 * Combatants with what the combat view needs: picture, type ("Monster" for library
 * creatures), effects, and the stat block (the monster's, the NPC's own, or one
 * made from a player's profile stats).
 */
export function loadParticipants(db: Database.Database, encounterId: number | string, participantId?: number | string): Record<string, unknown>[] {
  const rows = db.prepare(`
    SELECT
      ep.id, ep.encounter_id, ep.entity_id, ep.monster_id, ep.display_name, ep.duplicate_index,
      ep.initiative, ep.current_hp, ep.max_hp, ep.temp_hp, ep.sort_order, ep.is_ko, ep.notes,
      ep.kind, ep.combat_status, ep.in_reserve, ep.death_saves, ep.boss, ep.concentration, ep.turn_state, ep.resources, ep.side,
      CASE WHEN ep.monster_id IS NOT NULL THEN 'Monster' WHEN ep.kind != 'normal' THEN 'World' ELSE et.name END AS entity_type,
      COALESCE(e.image_url, m.image_url) AS entity_image,
      m.block AS monster_block,
      es.values_json AS stat_values
    FROM encounter_participants ep
    LEFT JOIN entities e ON e.id = ep.entity_id
    LEFT JOIN entity_types et ON et.id = e.type_id
    LEFT JOIN monsters m ON m.id = ep.monster_id
    LEFT JOIN entity_stats es ON es.entity_id = ep.entity_id
    WHERE ep.encounter_id = ? ${participantId ? 'AND ep.id = ?' : ''}
    ORDER BY ep.sort_order ASC
  `).all(...(participantId ? [encounterId, participantId] : [encounterId])) as Array<Record<string, unknown> & { monster_block: string | null, stat_values: string | null, entity_id: number | null }>
  const effects = db.prepare('SELECT * FROM encounter_effects WHERE participant_id = ?')
  /** Players bring their own slots and uses until the fight has its own count */
  const ownResources = (p: { entity_id: number | null } & Record<string, unknown>) => {
    if (p.entity_type !== 'Player' || !p.entity_id) return null
    const r = partyResources(db, p.entity_id)
    return Object.keys(r.slots).length || Object.keys(r.uses).length ? r : null
  }
  // Set up but not started: champions show the HP they'd walk in with today, not what it was when they were added
  const enc = db.prepare('SELECT name, status, campaign_id FROM encounters WHERE id = ?').get(encounterId) as { name: string, status: string, campaign_id: number } | undefined
  const waiting = !!enc && ['setup', 'initiative'].includes(enc.status) && !isTestRun(enc.name) && rows.some(r => r.entity_type === 'Player')
  const party = new Map((waiting ? getPartyStatus(db, enc.campaign_id) : []).map(pc => [pc.id, pc]))
  return rows.map(({ monster_block, stat_values, ...p }) => {
    const today = p.entity_id && p.duplicate_index === 0 ? party.get(p.entity_id) : undefined
    if (today?.max_hp) Object.assign(p, { max_hp: today.max_hp, current_hp: Math.min(today.max_hp, today.current_hp ?? today.max_hp), temp_hp: today.temp_hp })
    let statblock: StatBlock | null = null
    if (monster_block) statblock = parseJson<StatBlock>(monster_block)
    else if (p.entity_id) statblock = getNpcBlock(db, p.entity_id) ?? blockFromStats(stat_values)
    const form = p.entity_type === 'Player' && p.entity_id ? activeForm(db, p.entity_id) : null
    if (form) statblock = formBlock(db, form)
    return {
      ...p,
      form: form && { id: form.id, name: form.name, kept_hp: form.kept_hp, falls_back: form.own_bar && form.falls_back },
      death_saves: parseJson(p.death_saves),
      boss: parseJson(p.boss),
      turn_state: parseJson(p.turn_state),
      resources: parseJson(p.resources) ?? ownResources(p),
      effects: effects.all(p.id),
      statblock: withSpellNumbers(statblock),
    }
  })
}
