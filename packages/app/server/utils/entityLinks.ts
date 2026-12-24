import type Database from 'better-sqlite3'
import type { EntityLinks, EntityPeek, NamedPlace } from '../../types/entity-peek'

interface Row { id: number, name: string, type: string, location_id: number | null, metadata: string | null }

function readMeta(raw: string | null): Record<string, unknown> {
  try {
    const m = JSON.parse(raw || '{}')
    return m && typeof m === 'object' ? m : {}
  }
  catch {
    return {}
  }
}
const ids = (v: unknown) => (Array.isArray(v) ? v : [v]).map(Number).filter(n => Number.isInteger(n) && n > 0)

/** For every entry: the places, champions and factions it's tied to, whichever side the link was made from */
export function linksOf(db: Database.Database, campaignId: number): Record<number, EntityLinks> {
  const rows = db.prepare<[number], Row>(`
    SELECT e.id, e.name, t.name AS type, e.location_id, e.metadata
    FROM entities e JOIN entity_types t ON t.id = e.type_id
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL
  `).all(campaignId)
  const byId = new Map(rows.map(r => [r.id, r]))
  const out: Record<number, EntityLinks> = {}
  const add = (id: number, other: number) => {
    const o = byId.get(other)
    const kind = o?.type === 'Location' ? 'places' : o?.type === 'Player' ? 'players' : o?.type === 'Faction' ? 'factions' : null
    if (!kind || id === other || !byId.has(id)) return
    const mine = out[id] ??= { places: [], players: [], factions: [] }
    if (!mine[kind].includes(other)) mine[kind].push(other)
  }
  for (const r of rows) {
    if (r.location_id) add(r.id, r.location_id)
    if (r.type === 'Quest') for (const g of ids(readMeta(r.metadata).giver_ids ?? readMeta(r.metadata).giver_id)) add(r.id, g)
  }
  const relations = db.prepare<[number], { a: number, b: number }>(`
    SELECT r.from_entity_id AS a, r.to_entity_id AS b
    FROM entity_relations r JOIN entities e ON e.id = r.from_entity_id
    WHERE e.campaign_id = ?
  `).all(campaignId)
  for (const { a, b } of relations) {
    add(a, b)
    add(b, a)
  }
  return out
}

/** What a small preview needs about one entry, names included. A player's contact details stay out. */
export function peekAt(db: Database.Database, id: number): EntityPeek {
  const e = db.prepare<[number], Row & { description: string | null, image_url: string | null, parent_entity_id: number | null, campaign_id: number }>(`
    SELECT e.id, e.name, t.name AS type, e.location_id, e.metadata, e.description, e.image_url, e.parent_entity_id, e.campaign_id
    FROM entities e JOIN entity_types t ON t.id = e.type_id
    WHERE e.id = ? AND e.deleted_at IS NULL
  `).get(id)
  if (!e) throw createError({ statusCode: 404, message: 'Entity not found' })
  const linked = db.prepare<[number, number, number, number], { id: number, name: string, type: string, relation: string }>(`
    SELECT o.id, o.name, t.name AS type, r.relation_type AS relation
    FROM entity_relations r
    JOIN entities o ON o.id = CASE WHEN r.from_entity_id = ? THEN r.to_entity_id ELSE r.from_entity_id END
    JOIN entity_types t ON t.id = o.type_id
    WHERE (r.from_entity_id = ? OR r.to_entity_id = ?) AND o.id != ? AND o.deleted_at IS NULL
    ORDER BY r.id
  `).all(id, id, id, id)
  const place = (pid: number | null): NamedPlace | null => {
    if (!pid) return null
    const p = db.prepare<[number], { id: number, name: string, inside: string | null }>(`
      SELECT p.id, p.name, up.name AS inside FROM entities p
      LEFT JOIN entities up ON up.id = p.parent_entity_id AND up.deleted_at IS NULL
      WHERE p.id = ? AND p.deleted_at IS NULL
    `).get(pid)
    return p ? { id: p.id, name: p.name, inside: p.inside } : null
  }
  const isPrivate = (key: string) => e.type === 'Player' && ['email', 'phone', 'discord', 'player_name', 'notes'].includes(key)
  const metadata = Object.fromEntries(Object.entries(readMeta(e.metadata)).filter(([key]) => !isPrivate(key)))
  const named = (type: string) => linked.filter(l => l.type === type).map(l => ({ id: l.id, name: l.name, relation: l.relation }))
  const people = (list: number[]) => list.map(g => db.prepare<[number], { id: number, name: string }>('SELECT id, name FROM entities WHERE id = ? AND deleted_at IS NULL').get(g)).filter(x => !!x)
  // Where they are now wins; otherwise the first place they're tied to
  const where = place(e.type === 'Location' ? e.parent_entity_id : e.location_id) ?? place(e.type === 'Location' ? null : linked.find(l => l.type === 'Location')?.id ?? null)
  return {
    id: e.id,
    type: e.type,
    name: e.name,
    description: e.description,
    image_url: e.image_url,
    metadata,
    place: where,
    factions: e.type === 'Faction' ? [] : named('Faction'),
    leader: e.type === 'Faction' ? linked.find(l => l.type === 'NPC' && l.relation === 'leader')?.name ?? null : null,
    owners: e.type === 'Item' ? linked.filter(l => l.type === 'Player' || l.type === 'NPC').map(({ id, name, relation }) => ({ id, name, relation })) : [],
    givers: e.type === 'Quest' && !metadata.giver_hidden ? people(ids(metadata.giver_ids ?? metadata.giver_id)) : [],
  }
}
