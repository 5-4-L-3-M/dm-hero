import type Database from 'better-sqlite3'
import { sideOf, type CombatSide, type Encounter, type EncounterFace } from '../../types/encounter'
import { dangerOf, partyBudget, xpOf } from '../../types/encounter-budget'
import { readCharacterInfo, totalLevel } from '../../types/player'
import type { StatBlock } from '../../types/statblock'

const parse = <T>(raw: string | null): T | null => {
  try {
    return raw ? JSON.parse(raw) as T : null
  }
  catch {
    return null
  }
}

interface Row {
  encounter_id: number
  entity_id: number | null
  monster_id: number | null
  display_name: string
  side: CombatSide | null
  notes: string | null
  in_reserve: number
  entity_type: string
  image: string | null
  block: string | null
  metadata: string | null
}

/** The party's levels as they are now: everyone in the campaign who has one */
function partyLevels(db: Database.Database, campaignId: number): number[] {
  const rows = db.prepare(`
    SELECT e.metadata FROM entities e JOIN entity_types t ON t.id = e.type_id
    WHERE e.campaign_id = ? AND t.name = 'Player' AND e.deleted_at IS NULL
  `).all(campaignId) as Array<{ metadata: string | null }>
  return rows.map(r => totalLevel(readCharacterInfo(parse(r.metadata)))).filter((l): l is number => !!l)
}

/** The campaign's fights, each with who is in it and how hard it is */
export function listEncounters(db: Database.Database, campaignId: number): Encounter[] {
  const list = db.prepare(`
    SELECT id, campaign_id, session_id, name, status, round, current_turn_index, created_at, updated_at, finished_at
    FROM encounters WHERE campaign_id = ? AND deleted_at IS NULL
    ORDER BY updated_at DESC, id DESC
  `).all(campaignId) as Encounter[]
  const people = db.prepare(`
    SELECT p.encounter_id, p.entity_id, p.monster_id, p.display_name, p.side, p.notes, p.in_reserve,
      CASE WHEN p.monster_id IS NOT NULL THEN 'Monster' ELSE t.name END AS entity_type,
      COALESCE(m.image_url, e.image_url) AS image, COALESCE(m.block, s.block) AS block, e.metadata
    FROM encounter_participants p
    JOIN encounters n ON n.id = p.encounter_id
    LEFT JOIN entities e ON e.id = p.entity_id
    LEFT JOIN entity_types t ON t.id = e.type_id
    LEFT JOIN monsters m ON m.id = p.monster_id
    LEFT JOIN entity_statblocks s ON s.entity_id = p.entity_id
    WHERE n.campaign_id = ? AND n.deleted_at IS NULL AND p.kind = 'normal'
    ORDER BY p.sort_order, p.id
  `).all(campaignId) as Row[]
  const party = partyLevels(db, campaignId)

  return list.map((enc) => {
    const faces = new Map<string, EncounterFace>()
    const levels: Array<number | null> = []
    let xp = 0
    let unknown = 0
    const here = people.filter(p => p.encounter_id === enc.id)
    for (const p of here) {
      // Nobody marked them: an NPC in a fight stands against the party
      const side = sideOf(p) ?? 'enemy'
      const worth = side === 'enemy' ? xpOf(parse<StatBlock>(p.block)) : null
      if (side === 'enemy' && !p.in_reserve) {
        if (worth == null) unknown++
        else xp += worth
      }
      if (p.entity_type === 'Player' && !p.in_reserve) levels.push(totalLevel(readCharacterInfo(parse(p.metadata))))
      const key = `${side}-${p.monster_id ? `m${p.monster_id}` : `e${p.entity_id}`}`
      const seen = faces.get(key)
      if (seen) seen.count++
      else faces.set(key, { key, name: p.display_name, image: p.image, side, player: p.entity_type === 'Player', count: 1, xp: worth ?? 0 })
    }
    return {
      ...enc,
      _participantCount: here.length,
      // Strongest first, so the boss is the picture
      faces: [...faces.values()].sort((a, b) => b.xp - a.xp),
      danger: dangerOf(xp, partyBudget(levels.length ? levels : party)),
      unknown_strength: unknown,
    }
  })
}
