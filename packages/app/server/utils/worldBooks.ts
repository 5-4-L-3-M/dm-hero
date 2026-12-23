import type Database from 'better-sqlite3'
import { rosterBooks } from './roster'
import { cleanHex } from '../../types/story'
import { SETTLEMENT_TYPES } from '../../types/roster'
import type { WorldBook } from '../../types/bigWorld'

interface Place { id: number, name: string, image_url: string | null, parent: number | null, type: string | null }

/** The key that comes up most */
function most(ids: Array<number | null>): number | null {
  const n = new Map<number, number>()
  for (const id of ids) if (id) n.set(id, (n.get(id) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

/**
 * The roster books as parts of the world. A book holds the places on its roster
 * and everything inside its home. Until the DM picks a home or a map, they're
 * worked out: the town most of its places are in, the map with most of its pins.
 */
export function getWorldBooks(db: Database.Database, campaignId: number): WorldBook[] {
  rosterBooks(db, campaignId) // makes the first one
  const books = db.prepare('SELECT id, name, color, rules, home_id, map_id FROM roster_books WHERE campaign_id = ? ORDER BY sort_order, id')
    .all(campaignId) as Array<{ id: number, name: string, color: string | null, rules: string, home_id: number | null, map_id: number | null }>
  const places = new Map((db.prepare(`
    SELECT e.id, e.name, e.image_url, e.parent_entity_id AS parent, CASE WHEN json_valid(e.metadata) THEN json_extract(e.metadata, '$.type') END AS type
    FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'Location'
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL
  `).all(campaignId) as Place[]).map(p => [p.id, p]))
  const listed = db.prepare('SELECT location_id AS id, book_id FROM roster_places WHERE campaign_id = ?').all(campaignId) as Array<{ id: number, book_id: number | null }>
  const roles = db.prepare('SELECT location_id, npc_id FROM roster_roles WHERE campaign_id = ?').all(campaignId) as Array<{ location_id: number, npc_id: number | null }>
  const pins = db.prepare('SELECT m.map_id, m.entity_id FROM map_markers m JOIN campaign_maps c ON c.id = m.map_id WHERE c.campaign_id = ? AND c.deleted_at IS NULL').all(campaignId) as Array<{ map_id: number, entity_id: number }>
  const maps = new Map((db.prepare('SELECT id, name, image_url FROM campaign_maps WHERE campaign_id = ? AND deleted_at IS NULL').all(campaignId) as Array<{ id: number, name: string, image_url: string }>).map(m => [m.id, m]))

  const bookOf = new Map(listed.map(l => [l.id, books.some(b => b.id === l.book_id) ? l.book_id! : books[0]!.id]))
  const town = (id: number): number | null => {
    const seen = new Set<number>()
    for (let p = places.get(id); p && !seen.has(p.id); p = p.parent ? places.get(p.parent) : undefined) {
      seen.add(p.id)
      if (SETTLEMENT_TYPES.includes(String(p.type).toLowerCase())) return p.id
    }
    return places.get(id)?.parent ?? null
  }
  const homes = new Map(books.map((b) => {
    if (b.home_id && places.has(b.home_id)) return [b.id, b.home_id]
    // One book's town can't be another's by accident: a guess has to hold for most of its places
    const own = listed.filter(l => bookOf.get(l.id) === b.id && places.has(l.id))
    const guess = most(own.map(l => town(l.id)))
    return [b.id, guess && own.filter(l => town(l.id) === guess || l.id === guess).length * 2 >= own.length ? guess : null]
  }))
  const homeBook = new Map([...homes].filter(([, home]) => home).map(([book, home]) => [home!, book!]))

  // Nearest listed place or home, walking up
  const belongs = (id: number): number | null => {
    const seen = new Set<number>()
    for (let p = places.get(id); p && !seen.has(p.id); p = p.parent ? places.get(p.parent) : undefined) {
      seen.add(p.id)
      const book = bookOf.get(p.id) ?? homeBook.get(p.id)
      if (book) return book
    }
    return null
  }
  const inBook = new Map<number, number[]>(books.map(b => [b.id, []]))
  for (const id of places.keys()) {
    const book = belongs(id)
    if (book) inBook.get(book)!.push(id)
  }

  return books.map((b) => {
    const location_ids = inBook.get(b.id)!
    const own = new Set(listed.filter(l => bookOf.get(l.id) === b.id).map(l => l.id))
    const home = places.get(homes.get(b.id) ?? 0)
    const map = maps.get(b.map_id ?? 0) ?? maps.get(most(pins.filter(p => location_ids.includes(p.entity_id)).map(p => p.map_id)) ?? 0)
    const here = roles.filter(r => own.has(r.location_id))
    return {
      id: b.id,
      name: b.name,
      color: b.color,
      rules: b.rules,
      home_id: home?.id ?? null,
      home_name: home?.name ?? null,
      image_url: home?.image_url ?? null,
      map_id: map?.id ?? null,
      map_name: map?.name ?? null,
      map_image: map?.image_url ?? null,
      location_ids,
      faction_ids: [...own].filter(id => !places.has(id)),
      npc_ids: [...new Set(here.map(r => r.npc_id).filter((x): x is number => !!x))],
      open_roles: here.filter(r => !r.npc_id).length,
    }
  })
}

/** Change a book's home, map, colour or rules; only what's sent */
export function changeBook(db: Database.Database, id: number, campaignId: number, body: Record<string, unknown>) {
  const set = (column: string, value: unknown) => db.prepare(`UPDATE roster_books SET ${column} = ? WHERE id = ?`).run(value, id)
  if (body.home_id !== undefined) set('home_id', (db.prepare('SELECT id FROM entities WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL').get(Number(body.home_id), campaignId) as { id: number } | undefined)?.id ?? null)
  if (body.map_id !== undefined) set('map_id', (db.prepare('SELECT id FROM campaign_maps WHERE id = ? AND campaign_id = ? AND deleted_at IS NULL').get(Number(body.map_id), campaignId) as { id: number } | undefined)?.id ?? null)
  if (body.color !== undefined) set('color', cleanHex(body.color))
  if (body.rules !== undefined) set('rules', String(body.rules ?? '').slice(0, 20000))
}
