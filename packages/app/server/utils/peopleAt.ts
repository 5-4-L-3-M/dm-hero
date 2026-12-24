import type Database from 'better-sqlite3'
import type { PeopleAt, PersonAt } from '../../types/entity-peek'
import { linksOf } from './entityLinks'
import { getWhereabouts } from './tonight'

/**
 * Everyone at a place, the rooms and houses inside it included, with their position from the roster.
 * here: they are there now, or hold a position there and aren't set to be elsewhere.
 * tied: linked to it, but somewhere else (or dead).
 */
export function peopleAt(db: Database.Database, placeId: number): PeopleAt {
  const place = db.prepare(`
    SELECT e.id, e.campaign_id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'Location'
    WHERE e.id = ? AND e.deleted_at IS NULL`).get(placeId) as { id: number, campaign_id: number } | undefined
  if (!place) throw createError({ statusCode: 404, message: 'Place not found' })
  const inside = new Set((db.prepare(`
    WITH RECURSIVE down(id) AS (SELECT ? UNION SELECT e.id FROM entities e JOIN down ON e.parent_entity_id = down.id WHERE e.deleted_at IS NULL)
    SELECT id FROM down`).all(place.id) as { id: number }[]).map(r => r.id))
  const people = db.prepare(`
    SELECT e.id, e.name, e.image_url AS image, e.location_id, CASE WHEN json_valid(e.metadata) THEN json_extract(e.metadata, '$.status') END AS status
    FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'NPC'
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL AND e.archived_at IS NULL ORDER BY e.name COLLATE NOCASE
  `).all(place.campaign_id) as Array<Omit<PersonAt, 'roles'> & { location_id: number | null }>
  const roles = new Map<number, { role: string, own: boolean, order: number }[]>()
  const rows = db.prepare('SELECT npc_id, role, location_id FROM roster_roles WHERE campaign_id = ? AND npc_id IS NOT NULL ORDER BY sort_order, id').all(place.campaign_id) as { npc_id: number, role: string, location_id: number }[]
  rows.forEach((r, order) => {
    if (inside.has(r.location_id)) roles.set(r.npc_id, [...(roles.get(r.npc_id) ?? []), { role: r.role, own: r.location_id === place.id, order }])
  })
  const where = getWhereabouts(db, place.campaign_id)
  const links = linksOf(db, place.campaign_id)

  const here: { p: PersonAt, rank: number }[] = []
  const tied: PersonAt[] = []
  for (const { location_id, ...e } of people) {
    const mine = roles.get(e.id) ?? []
    // Their position at the place itself says more than one in a house inside it
    const own = mine.filter(r => r.own)
    const p = { ...e, roles: (own.length ? own : mine).map(r => r.role) }
    const at = where[e.id]
    const there = (!!at && inside.has(at)) || (mine.length > 0 && !location_id)
    if (there && e.status !== 'dead') here.push({ p, rank: own.length ? own[0]!.order : at === place.id ? 1e6 : mine.length ? 2e6 : 3e6 })
    else if (there || mine.length || links[e.id]?.places.includes(place.id)) tied.push(p)
  }
  return { here: here.sort((a, b) => a.rank - b.rank).map(x => x.p), tied }
}
