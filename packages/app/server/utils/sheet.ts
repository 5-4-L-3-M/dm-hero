import type Database from 'better-sqlite3'
import { followSheet, type Sheet } from '../../types/sheet'

const parse = (raw: string | null | undefined): Record<string, unknown> => {
  try {
    const v = raw ? JSON.parse(raw) : {}
    return v && typeof v === 'object' ? v : {}
  }
  catch {
    return {}
  }
}

/** A champion's own details and stat sheet together; null for anyone else */
export function readSheet(db: Database.Database, entityId: number): (Sheet & { hasStats: boolean }) | null {
  const r = db.prepare(`
    SELECT e.metadata, s.values_json FROM entities e
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    LEFT JOIN entity_stats s ON s.entity_id = e.id WHERE e.id = ?
  `).get(entityId) as { metadata: string | null, values_json: string | null } | undefined
  return r ? { metadata: parse(r.metadata), values: parse(r.values_json), hasStats: r.values_json !== null } : null
}

/** After either half was saved: the numbers built on the level and the scores move along */
export function settleSheet(db: Database.Database, entityId: number, before: ReturnType<typeof readSheet>) {
  const after = readSheet(db, entityId)
  if (!before || !after) return
  const now = followSheet(before, after)
  if (JSON.stringify(now.metadata) !== JSON.stringify(after.metadata)) db.prepare('UPDATE entities SET metadata = ? WHERE id = ?').run(JSON.stringify(now.metadata), entityId)
  if (after.hasStats && JSON.stringify(now.values) !== JSON.stringify(after.values)) db.prepare('UPDATE entity_stats SET values_json = ?, updated_at = datetime(\'now\') WHERE entity_id = ?').run(JSON.stringify(now.values), entityId)
}
