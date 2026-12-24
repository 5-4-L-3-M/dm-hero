import type Database from 'better-sqlite3'
import { TONIGHT_KINDS, TONIGHT_SEED, cleanTonightConfig, type TonightBlock, type TonightData, type TonightKind } from '../../types/tonight'
import { linksOf } from './entityLinks'
import { loadBoard } from './storyBoard'
import { parse } from './cards'

interface Row { id: number, campaign_id: number, kind: TonightKind, title: string | null, body: string, color: string | null, config: string, collapsed: number, side: number, sort_order: number }
const toBlock = (r: Row): TonightBlock => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, color: r.color, config: cleanTonightConfig(parse(r.config)), collapsed: !!r.collapsed, side: !!r.side, sort_order: r.sort_order })

export function requireBlock(db: Database.Database, id: unknown): Row {
  const row = db.prepare('SELECT * FROM tonight_blocks WHERE id = ?').get(Number(id)) as Row | undefined
  if (!row) throw createError({ statusCode: 404, message: 'Box not found' })
  return row
}
export const getBlock = (db: Database.Database, id: unknown): TonightBlock => toBlock(requireBlock(db, id))

/** A "Tonight: ..." page written by hand on the DM Screen: its parts by heading, to start from */
function writtenTonight(db: Database.Database, campaignId: number): Array<{ title: string, body: string }> {
  const row = db.prepare('SELECT body FROM dm_reference_sections WHERE campaign_id = ? AND title LIKE \'Tonight%\' ORDER BY id DESC LIMIT 1').get(campaignId) as { body: string } | undefined
  return (row?.body ?? '').split(/^##\s+/m).slice(1).map((part) => {
    const [title = '', ...rest] = part.split('\n')
    return { title: title.trim(), body: rest.join('\n').trim() }
  })
}

export function getBlocks(db: Database.Database, campaignId: number): TonightBlock[] {
  const list = () => (db.prepare('SELECT * FROM tonight_blocks WHERE campaign_id = ? ORDER BY sort_order, id').all(campaignId) as Row[]).map(toBlock)
  const made = list()
  if (made.length || db.prepare('SELECT 1 FROM campaign_options WHERE campaign_id = ? AND key = \'tonight_made\'').get(campaignId)) return made
  // First visit: the usual boxes, with the words from the DM's own Tonight page (which stays as it is)
  const written = writtenTonight(db, campaignId)
  const from = (re: RegExp) => written.find(w => re.test(w.title))
  db.transaction(() => {
    TONIGHT_SEED.forEach((s, i) => {
      const own = s.kind === 'notyet' ? from(/^don.?t/i) : s.config.name === 'before' ? from(/^before/i) : s.config.name === 'town' ? from(/rules/i) : undefined
      db.prepare('INSERT INTO tonight_blocks (campaign_id, kind, title, body, config, collapsed, side, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(campaignId, s.kind, s.config.name === 'town' && own ? own.title : null, own?.body ?? '', JSON.stringify(s.config), s.collapsed ? 1 : 0, s.side ? 1 : 0, i)
    })
    // Removing every box is allowed: they don't come back by themselves
    db.prepare('INSERT OR IGNORE INTO campaign_options (campaign_id, key, value) VALUES (?, \'tonight_made\', \'true\')').run(campaignId)
  })()
  return list()
}

export function addBlock(db: Database.Database, campaignId: number, input: Record<string, unknown>): TonightBlock {
  const kind = (TONIGHT_KINDS as readonly unknown[]).includes(input.kind) ? input.kind as TonightKind : 'text'
  getBlocks(db, campaignId) // make the starter boxes first, or the new one would keep them away
  const next = (db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM tonight_blocks WHERE campaign_id = ?').get(campaignId) as { n: number }).n
  const id = db.prepare('INSERT INTO tonight_blocks (campaign_id, kind, config, sort_order) VALUES (?, ?, \'{}\', ?)').run(campaignId, kind, next).lastInsertRowid
  return changeBlock(db, id, input)
}

export function changeBlock(db: Database.Database, id: unknown, input: Record<string, unknown>): TonightBlock {
  const b = toBlock(requireBlock(db, id))
  const has = (k: string) => input[k] !== undefined
  db.prepare('UPDATE tonight_blocks SET title = ?, body = ?, color = ?, config = ?, collapsed = ?, side = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
    has('title') ? String(input.title ?? '').trim().slice(0, 80) || null : b.title,
    has('body') ? String(input.body ?? '').slice(0, 50000) : b.body,
    has('color') ? (/^#[0-9a-f]{6}$/i.test(String(input.color)) ? String(input.color) : null) : b.color,
    JSON.stringify(has('config') ? cleanTonightConfig({ ...b.config, ...(input.config as object) }) : b.config),
    (has('collapsed') ? !!input.collapsed : b.collapsed) ? 1 : 0,
    (has('side') ? !!input.side : b.side) ? 1 : 0,
    has('sort_order') && Number.isFinite(Number(input.sort_order)) ? Math.round(Number(input.sort_order)) : b.sort_order,
    b.id,
  )
  return getBlock(db, b.id)
}

/** Champion → the last session a scene of theirs was played in (their own, or on their storyline) */
export function getLastScenes(db: Database.Database, campaignId: number): Record<number, number | null> {
  const board = loadBoard(db, campaignId)
  const number = new Map((db.prepare('SELECT id, session_number FROM sessions WHERE campaign_id = ? AND session_number IS NOT NULL').all(campaignId) as Array<{ id: number, session_number: number }>).map(s => [s.id, s.session_number]))
  const lineOf = new Map(board.storylines.filter(l => l.player_id).map(l => [l.id, l.player_id!]))
  const ownerOf = new Map(board.clusters.map(c => [c.id, c.storyline_id ? lineOf.get(c.storyline_id) : undefined]))
  const last = new Map<number, number>()
  for (const b of board.beats) {
    const n = b.played_session_id ? number.get(b.played_session_id) : undefined
    if (n === undefined) continue
    const who = b.entities.filter(e => e.type === 'Player').map(e => e.id)
    const owner = b.cluster_id ? ownerOf.get(b.cluster_id) : undefined
    for (const id of owner ? [...who, owner] : who) last.set(id, Math.max(last.get(id) ?? -Infinity, n))
  }
  const pcs = db.prepare('SELECT e.id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = \'Player\' WHERE e.campaign_id = ? AND e.deleted_at IS NULL').all(campaignId) as { id: number }[]
  return Object.fromEntries(pcs.map(({ id }) => [id, last.get(id) ?? null]))
}

/** Person → where they're set to be: their current place, or the one they're linked to (a house beats the city around it) */
export function getWhereabouts(db: Database.Database, campaignId: number): Record<number, number> {
  const people = db.prepare(`
    SELECT e.id, e.location_id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'NPC'
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL
  `).all(campaignId) as Array<{ id: number, location_id: number | null }>
  const links = linksOf(db, campaignId)
  const parent = new Map((db.prepare('SELECT id, parent_entity_id AS up FROM entities WHERE campaign_id = ? AND parent_entity_id IS NOT NULL').all(campaignId) as Array<{ id: number, up: number }>).map(r => [r.id, r.up]))
  const around = (id: number) => {
    const out = new Set<number>()
    for (let at = parent.get(id); at && !out.has(at); at = parent.get(at)) out.add(at)
    return out
  }
  return Object.fromEntries(people.flatMap((p) => {
    const all = links[p.id]?.places ?? []
    const places = all.filter(id => !all.some(other => other !== id && around(other).has(id)))
    const at = p.location_id ?? (places.length === 1 ? places[0] : null)
    return at ? [[p.id, at]] : []
  }))
}

export function getTonight(db: Database.Database, campaignId: number): TonightData {
  const ids = (sql: string) => (db.prepare(sql).all(campaignId) as { id: number }[]).map(r => r.id)
  return {
    blocks: getBlocks(db, campaignId),
    lastScene: getLastScenes(db, campaignId),
    whereabouts: getWhereabouts(db, campaignId),
    pinned: ids('SELECT DISTINCT m.entity_id AS id FROM map_markers m JOIN entities e ON e.id = m.entity_id WHERE e.campaign_id = ?'),
    stocked: ids('SELECT DISTINCT s.location_id AS id FROM shop_items s JOIN entities e ON e.id = s.location_id WHERE e.campaign_id = ?'),
  }
}
