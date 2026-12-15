import type Database from 'better-sqlite3'
import { CONDITIONS, conditionFor } from '../../types/combat-conditions'
import type { PartyStatusEntry } from '../../types/party-status'

const KEYS = new Set(CONDITIONS.map(c => c.key))

function parseConditions(raw: string | null): string[] {
  try {
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.filter((k): k is string => typeof k === 'string' && KEYS.has(k)) : []
  }
  catch {
    return []
  }
}

/** Every active PC of the campaign with their HP and conditions between fights */
export function getPartyStatus(db: Database.Database, campaignId: number): PartyStatusEntry[] {
  const rows = db.prepare(`
    SELECT e.id, e.name, e.image_url, e.metadata, s.current_hp, s.temp_hp, s.conditions
    FROM entities e
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    LEFT JOIN party_status s ON s.entity_id = e.id
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL AND e.archived_at IS NULL
    ORDER BY e.id
  `).all(campaignId) as Array<{ id: number, name: string, image_url: string | null, metadata: string | null, current_hp: number | null, temp_hp: number | null, conditions: string | null }>
  return rows.map((r) => {
    let max: number | null = null
    try {
      const hp = Number((JSON.parse(r.metadata || '{}') as { hp?: unknown }).hp)
      max = Number.isFinite(hp) && hp > 0 ? hp : null
    }
    catch { /* no sheet yet */ }
    return {
      id: r.id,
      name: r.name,
      image_url: r.image_url,
      max_hp: max,
      // Never set = at full health
      current_hp: r.current_hp ?? max,
      temp_hp: r.temp_hp ?? 0,
      conditions: parseConditions(r.conditions),
    }
  })
}

/** Change one PC's HP, temp HP or conditions; fields not sent stay as they are */
export function setPartyStatus(db: Database.Database, entityId: number, patch: { current_hp?: number | null, temp_hp?: number | null, conditions?: string[] }) {
  const now = db.prepare('SELECT current_hp, temp_hp, conditions FROM party_status WHERE entity_id = ?').get(entityId) as { current_hp: number | null, temp_hp: number, conditions: string | null } | undefined
  const hp = patch.current_hp !== undefined ? (patch.current_hp === null ? null : Math.max(0, Math.round(patch.current_hp))) : now?.current_hp ?? null
  const temp = patch.temp_hp !== undefined ? Math.max(0, Math.round(patch.temp_hp ?? 0)) : now?.temp_hp ?? 0
  const conds = patch.conditions !== undefined ? [...new Set(patch.conditions.filter(k => KEYS.has(k)))] : parseConditions(now?.conditions ?? null)
  db.prepare(`
    INSERT INTO party_status (entity_id, current_hp, temp_hp, conditions, updated_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(entity_id) DO UPDATE SET current_hp = excluded.current_hp, temp_hp = excluded.temp_hp, conditions = excluded.conditions, updated_at = CURRENT_TIMESTAMP
  `).run(entityId, hp, temp, conds.length ? JSON.stringify(conds) : null)
}

/** When a fight ends, the PCs walk away with the HP and conditions they ended it with */
export function keepPartyStatusFromEncounter(db: Database.Database, encounterId: number) {
  const pcs = db.prepare(`
    SELECT ep.id, ep.entity_id, ep.current_hp, ep.temp_hp
    FROM encounter_participants ep
    JOIN entities e ON e.id = ep.entity_id
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    WHERE ep.encounter_id = ? AND ep.in_reserve = 0 AND ep.combat_status != 'absent'
  `).all(encounterId) as Array<{ id: number, entity_id: number, current_hp: number | null, temp_hp: number | null }>
  const effects = db.prepare('SELECT name FROM encounter_effects WHERE participant_id = ?')
  for (const pc of pcs) {
    const conditions = (effects.all(pc.id) as Array<{ name: string }>).map(e => conditionFor(e.name)?.key).filter((k): k is string => !!k)
    setPartyStatus(db, pc.entity_id, { current_hp: pc.current_hp, temp_hp: pc.temp_hp ?? 0, conditions })
  }
}
