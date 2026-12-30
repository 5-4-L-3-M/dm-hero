import type Database from 'better-sqlite3'
import type { PlayerForm } from '../../types/player-form'
import { ABILITIES, type StatBlock } from '../../types/statblock'
import { getMonster } from './monsters'

// Other shapes of a champion. Reading only; turning into one touches HP, see formSwitch.ts.

type Row = Omit<PlayerForm, 'own_bar' | 'falls_back' | 'on'> & { own_bar: number, falls_back: number, is_on: number }
const SELECT = `
  SELECT f.id, f.player_id, f.monster_id, COALESCE(f.name, m.name, '') AS name, COALESCE(f.image, m.image_url) AS image_url,
    COALESCE(f.ac, json_extract(m.block, '$.ac')) AS ac, f.own_bar, COALESCE(f.hp_max, json_extract(m.block, '$.hp')) AS hp_max,
    f.falls_back, f.temp_hp, f.is_on, f.kept_hp
  FROM player_forms f JOIN entities p ON p.id = f.player_id LEFT JOIN monsters m ON m.id = f.monster_id`
const shape = ({ is_on, own_bar, falls_back, ...f }: Row): PlayerForm => ({ ...f, own_bar: !!own_bar && !!f.hp_max, falls_back: !!falls_back, on: !!is_on })

export const getForms = (db: Database.Database, campaignId: number): PlayerForm[] =>
  (db.prepare(`${SELECT} WHERE p.campaign_id = ? ORDER BY f.id`).all(campaignId) as Row[]).map(shape)
export function getForm(db: Database.Database, id: number): PlayerForm | null {
  const row = db.prepare(`${SELECT} WHERE f.id = ?`).get(id) as Row | undefined
  return row ? shape(row) : null
}
export function activeForm(db: Database.Database, playerId: number): PlayerForm | null {
  const row = db.prepare(`${SELECT} WHERE f.player_id = ? AND f.is_on = 1`).get(playerId) as Row | undefined
  return row ? shape(row) : null
}

/** The creature's block with what this form says, and the champion's own mind: INT, WIS and CHA stay theirs */
export function formBlock(db: Database.Database, form: PlayerForm): StatBlock {
  const block: StatBlock = { ...(form.monster_id ? getMonster(db, form.monster_id)?.block : null) }
  if (form.ac !== null) {
    if (block.ac !== form.ac) block.ac_note = null
    block.ac = form.ac
  }
  if (form.own_bar) {
    if (block.hp !== form.hp_max) block.hp_formula = null
    block.hp = form.hp_max
  }
  // Their own HP is on the screen already
  else {
    block.hp = null
    block.hp_formula = null
  }
  const own = db.prepare('SELECT values_json FROM entity_stats WHERE entity_id = ?').get(form.player_id) as { values_json: string | null } | undefined
  const values = JSON.parse(own?.values_json || '{}') as Record<string, unknown>
  for (const a of ABILITIES.slice(3)) {
    const v = values[a]
    const n = Number(v && typeof v === 'object' ? (v as { value?: unknown }).value : v)
    if (n) block[a] = n
  }
  return block
}
