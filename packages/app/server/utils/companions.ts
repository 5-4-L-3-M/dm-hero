import type Database from 'better-sqlite3'
import type { Companion } from '../../types/companion'

type Body = Record<string, unknown>
const fail = (statusCode: number, message: string) => createError({ statusCode, message })
const text = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 80) || null : null)
const file = (v: unknown) => (typeof v === 'string' && /^[\w-][\w .()-]*\.\w{2,5}$/.test(v) ? v : null)

const SELECT = `
  SELECT c.id, c.player_id, c.entity_id, COALESCE(c.name, e.name, '') AS name, COALESCE(c.image, e.image_url) AS image_url, c.is_out
  FROM companions c
  JOIN entities p ON p.id = c.player_id
  LEFT JOIN entities e ON e.id = c.entity_id
  WHERE (c.entity_id IS NULL OR (e.deleted_at IS NULL AND e.archived_at IS NULL))`
const shape = ({ is_out, ...c }: Omit<Companion, 'out'> & { is_out: number }): Companion => ({ ...c, out: !!is_out })

/** Every champion's companions, in the order the DM gave them */
export function getCompanions(db: Database.Database, campaignId: number): Companion[] {
  return (db.prepare(`${SELECT} AND p.campaign_id = ? ORDER BY c.sort_order, c.id`).all(campaignId) as Parameters<typeof shape>[0][]).map(shape)
}

function one(db: Database.Database, id: unknown): Companion {
  const row = db.prepare(`${SELECT} AND c.id = ?`).get(Number(id) || 0) as Parameters<typeof shape>[0] | undefined
  if (!row) throw fail(404, 'Companion not found')
  return shape(row)
}

function requirePlayer(db: Database.Database, id: unknown): { id: number, campaign_id: number } {
  const pc = db.prepare(`
    SELECT e.id, e.campaign_id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    WHERE e.id = ? AND e.deleted_at IS NULL`).get(Number(id) || 0) as { id: number, campaign_id: number } | undefined
  if (!pc) throw fail(404, 'Player not found')
  return pc
}

/** They come out right away: that's why you add them */
export function addCompanion(db: Database.Database, body: Body): Companion {
  const pc = requirePlayer(db, body.player_id)
  let entity: number | null = null
  if (body.entity_id != null) {
    entity = Number(body.entity_id)
    if (entity === pc.id || !db.prepare('SELECT 1 FROM entities WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL').get(entity, pc.campaign_id)) throw fail(404, 'Not found in this campaign')
    const have = db.prepare('SELECT id FROM companions WHERE player_id = ? AND entity_id = ?').get(pc.id, entity) as { id: number } | undefined
    if (have) return changeCompanion(db, have.id, { out: true })
  }
  const name = text(body.name)
  const image = file(body.image)
  if (!entity && !name && !image) throw fail(400, 'A companion needs entity_id, a name or an image')
  const last = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS n FROM companions WHERE player_id = ?').get(pc.id) as { n: number }
  const id = db.prepare('INSERT INTO companions (player_id, entity_id, name, image, is_out, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .run(pc.id, entity, name, image, body.out === false ? 0 : 1, last.n + 1).lastInsertRowid
  return one(db, id)
}

/** name or image null = back to what their page says. by: -1 or 1 moves them in the row */
export function changeCompanion(db: Database.Database, id: unknown, body: Body): Companion {
  const now = one(db, id)
  const set = (column: string, v: unknown) => db.prepare(`UPDATE companions SET ${column} = ? WHERE id = ?`).run(v, now.id)
  db.transaction(() => {
    if ('name' in body) set('name', text(body.name))
    if ('image' in body) set('image', file(body.image))
    if (typeof body.out === 'boolean') set('is_out', body.out ? 1 : 0)
    if (body.by === 1 || body.by === -1) {
      const row = (db.prepare('SELECT id FROM companions WHERE player_id = ? ORDER BY sort_order, id').all(now.player_id) as { id: number }[]).map(r => r.id)
      const at = row.indexOf(now.id)
      const to = at + body.by
      if (to >= 0 && to < row.length) {
        row.splice(at, 1)
        row.splice(to, 0, now.id)
        row.forEach((x, i) => db.prepare('UPDATE companions SET sort_order = ? WHERE id = ?').run(i + 1, x))
      }
    }
  })()
  return one(db, now.id)
}

/** Only the tie to the champion goes; an NPC keeps their page */
export function removeCompanion(db: Database.Database, id: unknown) {
  db.prepare('DELETE FROM companions WHERE id = ?').run(one(db, id).id)
  return { ok: true }
}
