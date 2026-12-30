import type Database from 'better-sqlite3'
import { CONDITIONS, conditionFor } from '../../types/combat-conditions'
import type { CombatResources, CombatStatus } from '../../types/encounter'
import { cleanInspiration, type PartyStatusEntry, type PartyStatusPatch } from '../../types/party-status'
import { classResources, cleanResources } from '../../types/class-resources'
import { resourcesFromBlock } from '../../types/action-steps'
import { loadWarning, readCarryBonus } from '../../types/inventory'
import { getCompanions } from './companions'
import { activeForm, getForms } from './playerForms'
import { getPlayerInventory } from './inventory'
import { getNpcBlock } from './monsters'
import { readCharacterInfo } from '../../types/player'

// Asked each time: the DM can add conditions
const isCondition = (key: string) => CONDITIONS.some(c => c.key === key)

function parseConditions(raw: string | null): string[] {
  try {
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.filter((k): k is string => typeof k === 'string' && isCondition(k)) : []
  }
  catch {
    return []
  }
}

function parseMetadata(raw: string | null): Record<string, unknown> {
  try {
    const m = raw ? JSON.parse(raw) : {}
    return m && typeof m === 'object' ? m : {}
  }
  catch {
    return {}
  }
}

function parseResources(raw: string | null): CombatResources | null {
  try {
    return raw ? cleanResources(JSON.parse(raw)) : null
  }
  catch {
    return null
  }
}

interface StatusRow {
  current_hp: number | null
  temp_hp: number | null
  conditions: string | null
  resources: string | null
}

/** A PC's own slots and uses outside a fight: what was saved, else what their classes bring */
export function partyResources(db: Database.Database, entityId: number): CombatResources {
  const r = db.prepare('SELECT e.metadata, s.resources FROM entities e LEFT JOIN party_status s ON s.entity_id = e.id WHERE e.id = ?').get(entityId) as { metadata: string | null, resources: string | null } | undefined
  return parseResources(r?.resources ?? null) ?? defaultResources(db, entityId, parseMetadata(r?.metadata ?? null))
}

/** Never changed by hand: what their classes bring, plus what's written in their stat block */
function defaultResources(db: Database.Database, entityId: number, meta: Record<string, unknown>): CombatResources {
  const cls = classResources(readCharacterInfo(meta).classes)
  const block = resourcesFromBlock(getNpcBlock(db, entityId))
  return { slots: { ...cls.slots, ...block.slots }, uses: { ...cls.uses, ...block.uses } }
}

interface Fighter {
  id: number
  encounter_id: number
  entity_id: number
  current_hp: number
  max_hp: number
  temp_hp: number | null
  combat_status: CombatStatus
  resources: string | null
}

/** A test run is a rehearsal: it never touches the party's real HP */
export const isTestRun = (name: string) => name.endsWith('(test run)')

/** The PCs standing in the campaign's running fight */
function fightersOf(db: Database.Database, campaignId: number): Map<number, Fighter> {
  const enc = (db.prepare('SELECT id, name FROM encounters WHERE status = \'active\' AND deleted_at IS NULL AND campaign_id = ? ORDER BY updated_at DESC, id DESC').all(campaignId) as Array<{ id: number, name: string }>)
    .find(e => !isTestRun(e.name))
  if (!enc) return new Map()
  const rows = db.prepare(`
    SELECT ep.id, ep.encounter_id, ep.entity_id, ep.current_hp, ep.max_hp, ep.temp_hp, ep.combat_status, ep.resources
    FROM encounter_participants ep
    JOIN entities e ON e.id = ep.entity_id
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    WHERE ep.encounter_id = ? AND ep.in_reserve = 0 AND ep.combat_status != 'absent'
  `).all(enc.id) as Fighter[]
  return new Map(rows.map(r => [r.entity_id, r]))
}

const conditionsOf = (db: Database.Database, participantId: number) =>
  [...new Set((db.prepare('SELECT name FROM encounter_effects WHERE participant_id = ?').all(participantId) as Array<{ name: string }>)
    .map(e => conditionFor(e.name)?.key).filter((k): k is string => !!k))]

/**
 * Every active PC of the campaign with the one HP number that counts right now:
 * the running fight's while they're in it, their own between fights.
 */
export function getPartyStatus(db: Database.Database, campaignId: number): PartyStatusEntry[] {
  const rows = db.prepare(`
    SELECT e.id, e.name, e.image_url, e.metadata, s.current_hp, s.temp_hp, s.conditions, s.resources, s.off_stream
    FROM entities e
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    LEFT JOIN party_status s ON s.entity_id = e.id
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL AND e.archived_at IS NULL
    ORDER BY e.id
  `).all(campaignId) as Array<StatusRow & { id: number, name: string, image_url: string | null, metadata: string | null, off_stream: number | null }>
  const fighters = fightersOf(db, campaignId)
  const allCompanions = getCompanions(db, campaignId)
  const allForms = getForms(db, campaignId)
  return rows.map((r) => {
    const meta = parseMetadata(r.metadata)
    const forms = allForms.filter(f => f.player_id === r.id)
    const shape = forms.find(f => f.on)
    const hp = shape?.own_bar ? shape.hp_max! : Number(meta.hp)
    const max = Number.isFinite(hp) && hp > 0 ? hp : null
    const ac = readCharacterInfo(meta).ac
    const own = parseResources(r.resources) ?? defaultResources(db, r.id, meta)
    const bag = getPlayerInventory(db, r.id, readCarryBonus(meta))
    const load = { carried: bag.carried, capacity: bag.thresholds?.capacity ?? null, warning: loadWarning(bag.carried, bag.thresholds) }
    const companions = allCompanions.filter(c => c.player_id === r.id)
    const f = fighters.get(r.id)
    if (f && f.max_hp > 0) {
      return {
        id: r.id,
        name: r.name,
        image_url: r.image_url,
        max_hp: f.max_hp,
        current_hp: Math.max(0, f.current_hp),
        temp_hp: f.temp_hp ?? 0,
        ac,
        forms,
        inspiration: cleanInspiration(meta.inspiration),
        off_stream: !!r.off_stream,
        conditions: conditionsOf(db, f.id),
        resources: parseResources(f.resources) ?? own,
        load,
        companions,
        fight: { encounter_id: f.encounter_id, participant_id: f.id, combat_status: f.combat_status },
      }
    }
    return {
      id: r.id,
      name: r.name,
      image_url: r.image_url,
      max_hp: max,
      // Never set = at full health
      current_hp: r.current_hp ?? max,
      temp_hp: r.temp_hp ?? 0,
      ac,
      forms,
      inspiration: cleanInspiration(meta.inspiration),
      off_stream: !!r.off_stream,
      conditions: parseConditions(r.conditions),
      resources: own,
      load,
      companions,
      fight: null,
    }
  })
}

/** Change one PC's own HP, temp HP, conditions or resources; fields not sent stay as they are (resources null = back to the class defaults) */
export function setPartyStatus(db: Database.Database, entityId: number, patch: Omit<PartyStatusPatch, 'resources'> & { resources?: CombatResources | null }) {
  const now = db.prepare('SELECT current_hp, temp_hp, conditions, resources FROM party_status WHERE entity_id = ?').get(entityId) as StatusRow | undefined
  const hp = patch.current_hp !== undefined ? (patch.current_hp === null ? null : Math.max(0, Math.round(patch.current_hp))) : now?.current_hp ?? null
  const temp = patch.temp_hp !== undefined ? Math.max(0, Math.round(patch.temp_hp ?? 0)) : now?.temp_hp ?? 0
  const conds = patch.conditions !== undefined ? [...new Set(patch.conditions.filter(k => isCondition(k)))] : parseConditions(now?.conditions ?? null)
  const cleaned = patch.resources !== undefined ? cleanResources(patch.resources) : parseResources(now?.resources ?? null)
  db.prepare(`
    INSERT INTO party_status (entity_id, current_hp, temp_hp, conditions, resources, updated_at) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(entity_id) DO UPDATE SET current_hp = excluded.current_hp, temp_hp = excluded.temp_hp, conditions = excluded.conditions, resources = excluded.resources, updated_at = CURRENT_TIMESTAMP
  `).run(entityId, hp, temp, conds.length ? JSON.stringify(conds) : null, cleaned ? JSON.stringify(cleaned) : null)
}

/**
 * A change from the party bar, the Party card or Claude. While the PC is in the
 * running fight it goes to the fight, so the fight, the bar and OBS never disagree;
 * their own HP gets it when the fight ends.
 */
export function changePartyStatus(db: Database.Database, entityId: number, patch: Omit<PartyStatusPatch, 'resources'> & { resources?: CombatResources | null }) {
  // Lives with the champion, in a fight or out of it
  if (patch.inspiration !== undefined) {
    db.prepare('UPDATE entities SET metadata = json_set(COALESCE(metadata, \'{}\'), \'$.inspiration\', ?), updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(cleanInspiration(patch.inspiration), entityId)
  }
  // The same in a fight or out of it
  if (patch.off_stream !== undefined) {
    db.prepare('INSERT INTO party_status (entity_id, off_stream) VALUES (?, ?) ON CONFLICT(entity_id) DO UPDATE SET off_stream = excluded.off_stream').run(entityId, patch.off_stream ? 1 : 0)
  }
  const { inspiration: _, off_stream: __, over: ___, ...rest } = patch
  if (Object.values(rest).every(v => v === undefined)) return
  const pc = db.prepare('SELECT campaign_id FROM entities WHERE id = ?').get(entityId) as { campaign_id: number } | undefined
  const f = pc ? fightersOf(db, pc.campaign_id).get(entityId) : undefined
  if (!f || f.max_hp <= 0) return setPartyStatus(db, entityId, patch)

  db.transaction(() => {
    if (patch.current_hp !== undefined) {
      const hp = Math.min(f.max_hp, Math.max(0, Math.round(patch.current_hp ?? f.max_hp)))
      // Dropping to 0 goes down, any healing gets them back up (dead stays dead until you say so)
      const status = f.combat_status === 'dead' ? 'dead' : hp === 0 ? (f.combat_status === 'stable' ? 'stable' : 'downed') : 'active'
      db.prepare('UPDATE encounter_participants SET current_hp = ?, combat_status = ?, is_ko = ? WHERE id = ?').run(hp, status, status === 'active' ? 0 : 1, f.id)
      if (status === 'active') db.prepare('UPDATE encounter_participants SET death_saves = NULL WHERE id = ?').run(f.id)
    }
    if (patch.temp_hp !== undefined) db.prepare('UPDATE encounter_participants SET temp_hp = ? WHERE id = ?').run(Math.max(0, Math.round(patch.temp_hp ?? 0)), f.id)
    if (patch.resources !== undefined) {
      const res = patch.resources === null ? null : cleanResources(patch.resources)
      if (patch.resources === null) setPartyStatus(db, entityId, { resources: null })
      db.prepare('UPDATE encounter_participants SET resources = ? WHERE id = ?').run(res ? JSON.stringify(res) : null, f.id)
    }
    if (patch.conditions !== undefined) {
      const want = new Set(patch.conditions.filter(k => isCondition(k)))
      const effects = db.prepare('SELECT id, name FROM encounter_effects WHERE participant_id = ?').all(f.id) as Array<{ id: number, name: string }>
      for (const e of effects) {
        const key = conditionFor(e.name)?.key
        if (!key) continue
        // Ones already there keep their timer
        if (want.has(key)) want.delete(key)
        else db.prepare('DELETE FROM encounter_effects WHERE id = ?').run(e.id)
      }
      for (const key of want) {
        const c = CONDITIONS.find(x => x.key === key)!
        db.prepare('INSERT INTO encounter_effects (participant_id, name, icon, duration_type) VALUES (?, ?, ?, \'infinite\')').run(f.id, c.name, c.icon)
      }
    }
  })()
}

/** When a fight ends, the PCs walk away with the HP and conditions they ended it with */
export function keepPartyStatusFromEncounter(db: Database.Database, encounterId: number) {
  const enc = db.prepare('SELECT name FROM encounters WHERE id = ?').get(encounterId) as { name: string } | undefined
  if (!enc || isTestRun(enc.name)) return
  const pcs = db.prepare(`
    SELECT ep.id, ep.entity_id, ep.current_hp, ep.max_hp, ep.temp_hp, ep.resources
    FROM encounter_participants ep
    JOIN entities e ON e.id = ep.entity_id
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    WHERE ep.encounter_id = ? AND ep.in_reserve = 0 AND ep.combat_status != 'absent'
  `).all(encounterId) as Array<{ id: number, entity_id: number, current_hp: number | null, max_hp: number, temp_hp: number | null, resources: string | null }>
  for (const pc of pcs) {
    const resources = parseResources(pc.resources)
    setPartyStatus(db, pc.entity_id, {
      // Added without HP (0/0): that says nothing about how they are
      ...(pc.max_hp > 0 ? { current_hp: pc.current_hp, temp_hp: pc.temp_hp ?? 0 } : {}),
      conditions: conditionsOf(db, pc.id),
      ...(resources ? { resources } : {}),
    })
  }
}

/**
 * When a fight starts, the PCs walk in as they are now. Encounters are often set
 * up weeks ahead, so the HP and max HP saved back then may be long out of date.
 */
export function bringPartyStatusToEncounter(db: Database.Database, encounterId: number) {
  const enc = db.prepare('SELECT name FROM encounters WHERE id = ?').get(encounterId) as { name: string } | undefined
  if (!enc || isTestRun(enc.name)) return
  const pcs = db.prepare(`
    SELECT ep.id, ep.entity_id, e.metadata, s.current_hp, s.temp_hp, s.conditions
    FROM encounter_participants ep
    JOIN entities e ON e.id = ep.entity_id
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    LEFT JOIN party_status s ON s.entity_id = e.id
    WHERE ep.encounter_id = ? AND ep.duplicate_index = 0
  `).all(encounterId) as Array<{ id: number, entity_id: number, metadata: string | null, current_hp: number | null, temp_hp: number | null, conditions: string | null }>
  for (const pc of pcs) {
    const shape = activeForm(db, pc.entity_id)
    const max = shape?.own_bar ? shape.hp_max! : Number(parseMetadata(pc.metadata).hp)
    if (!Number.isFinite(max) || max <= 0) continue
    const hp = Math.min(max, pc.current_hp ?? max)
    db.prepare(`UPDATE encounter_participants SET max_hp = ?, current_hp = ?, temp_hp = ?,
      combat_status = CASE WHEN ? = 0 AND combat_status = 'active' THEN 'downed' ELSE combat_status END,
      is_ko = CASE WHEN ? = 0 THEN 1 ELSE is_ko END WHERE id = ?`).run(max, hp, pc.temp_hp ?? 0, hp, hp, pc.id)
    const have = new Set(conditionsOf(db, pc.id))
    for (const key of parseConditions(pc.conditions)) {
      const c = CONDITIONS.find(x => x.key === key)
      if (c && !have.has(key)) db.prepare('INSERT INTO encounter_effects (participant_id, name, icon, duration_type) VALUES (?, ?, ?, \'infinite\')').run(pc.id, c.name, c.icon)
    }
  }
}
