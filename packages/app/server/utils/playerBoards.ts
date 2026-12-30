import type Database from 'better-sqlite3'
import { createHash } from 'node:crypto'
import { BOARD_LOOKS, CARD_KINDS, cardImage, cardName, cardShape, freeSpot, isMoney, isPoster, isShown, POSTER_WORDS, WIDE, type CardKind, type LiveBoard, type PlayerBoard, type PlayerBoards, type PlayerCard, type ShownBoard } from '../../types/player-board'
import { normalizeText } from './normalize'
import { boardShops } from './boardShop'
import { livePageId, markBoardPagesSeen, pageOf, shownPage, takeDownPage } from './shownPage'
import { entityInCampaign } from './storyBoard'

type Body = Record<string, unknown>
type CardRow = PlayerCard & { campaign_id: number, entity_meta: string | null }
const FLAGS = ['show_picture', 'show_name', 'show_info', 'show_amount', 'only_me', 'pinned', 'no_pin', 'no_paper'] as const
const WIDTH: Record<CardKind, number> = { photo: 16, note: 17, money: 11, wanted: 14, missing: 14, page: 24 }

const clamp = (v: unknown, min: number, max: number, or: number) => {
  const n = Number(v)
  return v !== null && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : or
}
const textOrNull = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
/** Only a plain name in the uploads folder */
export const fileOrNull = (v: unknown) => (typeof v === 'string' && /^[\w-][\w .()-]*\.\w{2,5}$/.test(v) ? v : null)
const colorOrNull = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null)
const fail = (statusCode: number, message: string) => createError({ statusCode, message })

/** Something short that says what it is: "Baker, human". Hidden from players until it's switched on. */
export function shortInfo(type: string | null, meta: string | null): string {
  let m: Body = {}
  try {
    m = JSON.parse(meta ?? '{}') ?? {}
  }
  catch { /* no details, then */ }
  const words = (v: unknown) => (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string' && !!x.trim()).map(x => x.replace(/^custom_/, '').replace(/[_-]+/g, ' ').trim())
  const parts = type === 'NPC' || type === 'Player' ? [...words(m.class).slice(0, 1), ...words(m.race)] : [...words(m.type).slice(0, 1)]
  const line = parts.join(', ').toLowerCase()
  return line.charAt(0).toUpperCase() + line.slice(1)
}

const CARDS = `
  SELECT c.*, COALESCE(e.name, d.title) AS entity_name, t.name AS entity_type, e.image_url AS entity_image, e.metadata AS entity_meta
  FROM player_board_items c LEFT JOIN entities e ON e.id = c.entity_id LEFT JOIN entity_types t ON t.id = e.type_id
  LEFT JOIN entity_documents d ON d.id = c.document_id LEFT JOIN entities o ON o.id = d.entity_id
  WHERE (c.entity_id IS NULL OR e.deleted_at IS NULL) AND (c.document_id IS NULL OR o.deleted_at IS NULL)`
function toCard(db: Database.Database, row: CardRow): PlayerCard {
  const { campaign_id: _c, entity_meta: meta, ...card } = row
  for (const f of FLAGS) card[f] = !!card[f]
  return { ...card, html: card.document_id ? pageOf(db, _c, card.document_id)?.html ?? null : null, info: card.info ?? (card.kind === 'missing' ? null : shortInfo(card.entity_type, meta) || null) }
}
function cardRow(db: Database.Database, id: unknown): CardRow {
  const row = db.prepare(`${CARDS} AND c.id = ?`).get(Number(id)) as CardRow | undefined
  if (!row) throw fail(404, 'Card not found')
  return row
}
function boardRow(db: Database.Database, id: unknown): PlayerBoard & { campaign_id: number } {
  const row = db.prepare('SELECT * FROM player_boards WHERE id = ?').get(Number(id)) as PlayerBoard & { campaign_id: number } | undefined
  if (!row) throw fail(404, 'Board not found')
  return row
}

export function getPlayerBoards(db: Database.Database, campaignId: number): PlayerBoards {
  const cards = (db.prepare(`${CARDS} AND c.campaign_id = ? ORDER BY c.z, c.id`).all(campaignId) as CardRow[]).map(r => toCard(db, r))
  return {
    boards: db.prepare('SELECT id, name, look, image, sort_order FROM player_boards WHERE campaign_id = ? ORDER BY sort_order, id').all(campaignId) as PlayerBoard[],
    cards,
    strings: db.prepare('SELECT s.id, s.a, s.b, s.color FROM player_board_strings s JOIN player_board_items c ON c.id = s.a WHERE c.campaign_id = ? ORDER BY s.id').all(campaignId) as PlayerBoards['strings'],
    live: liveBoard(db, campaignId),
    page: livePageId(db, campaignId),
    shops: boardShops(db, campaignId),
    ratio: frameRatio(db, campaignId),
  }
}

/** The page in OBS says how big it is there, so the DM's board has the same shape */
export function setFrame(db: Database.Database, campaignId: number, ratio: unknown) {
  const r = Number(ratio)
  if (!(r > 0.3 && r < 6)) throw fail(400, 'ratio is width by height')
  db.prepare('INSERT OR REPLACE INTO player_board_frame (campaign_id, ratio) SELECT id, ? FROM campaigns WHERE id = ?').run(Math.round(r * 1000) / 1000, campaignId)
  return { ok: true }
}
const frameRatio = (db: Database.Database, campaignId: number) => (db.prepare('SELECT ratio FROM player_board_frame WHERE campaign_id = ?').get(campaignId) as { ratio: number } | undefined)?.ratio ?? WIDE

/** What's on the stream, or null for the map. A board that's gone can't be on it. */
function liveBoard(db: Database.Database, campaignId: number): LiveBoard | null {
  return db.prepare(`
    SELECT l.kind, l.board_id FROM player_board_live l WHERE l.campaign_id = ? AND CASE l.kind
      WHEN 'shop' THEN EXISTS (SELECT 1 FROM player_board_shops s JOIN entities e ON e.id = s.location_id AND e.deleted_at IS NULL WHERE s.location_id = l.board_id)
      WHEN 'board' THEN EXISTS (SELECT 1 FROM player_boards b WHERE b.id = l.board_id)
      ELSE EXISTS (SELECT 1 FROM boards b WHERE b.id = l.board_id AND b.for_players = 1) END
  `).get(campaignId) as LiveBoard | undefined ?? null
}
export function setLiveBoard(db: Database.Database, campaignId: number, body: Body) {
  // Picking what's on also puts a page away that was held up in front of it
  takeDownPage(db, campaignId)
  if (body.kind === 'shop') {
    if (!boardShops(db, campaignId).some(s => s.id === Number(body.board_id))) throw fail(404, 'That shop isn\'t on the board')
    db.prepare('INSERT OR REPLACE INTO player_board_live (campaign_id, kind, board_id) VALUES (?, \'shop\', ?)').run(campaignId, Number(body.board_id))
  }
  else if (body.kind === 'map') db.prepare('DELETE FROM player_board_live WHERE campaign_id = ?').run(campaignId)
  else {
    const quest = body.kind === 'quest'
    const found = db.prepare(`SELECT id FROM ${quest ? 'boards' : 'player_boards'} WHERE id = ? AND campaign_id = ? ${quest ? 'AND for_players = 1' : ''}`).get(Number(body.board_id), campaignId)
    if (!found) throw fail(404, quest ? 'That board isn\'t marked "for players"' : 'Board not found')
    db.prepare('INSERT OR REPLACE INTO player_board_live (campaign_id, kind, board_id) VALUES (?, ?, ?)').run(campaignId, quest ? 'quest' : 'board', Number(body.board_id))
  }
  markBoardPagesSeen(db, campaignId)
  return { live: liveBoard(db, campaignId), page: null }
}

export function addPlayerBoard(db: Database.Database, campaignId: number, body: Body) {
  const name = textOrNull(body.name, 60)
  if (!name) throw fail(400, 'name is required')
  const look = BOARD_LOOKS.find(l => l === body.look) ?? 'cork'
  const last = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM player_boards WHERE campaign_id = ?').get(campaignId) as { n: number }
  return { id: Number(db.prepare('INSERT INTO player_boards (campaign_id, name, look, sort_order) VALUES (?, ?, ?, ?)').run(campaignId, name, look, last.n).lastInsertRowid) }
}
export function changePlayerBoard(db: Database.Database, id: unknown, body: Body) {
  const b = boardRow(db, id)
  // Picking a look puts the picture away
  const image = 'image' in body ? fileOrNull(body.image) : 'look' in body ? null : b.image
  db.prepare('UPDATE player_boards SET name = ?, look = ?, image = ?, sort_order = ? WHERE id = ?')
    .run(textOrNull(body.name, 60) ?? b.name, BOARD_LOOKS.find(l => l === body.look) ?? b.look, image, 'sort_order' in body ? clamp(body.sort_order, 0, 999, b.sort_order) : b.sort_order, b.id)
  return { ok: true }
}
export function removePlayerBoard(db: Database.Database, id: unknown) {
  db.prepare('DELETE FROM player_boards WHERE id = ?').run(boardRow(db, id).id)
  return { ok: true }
}

/** Kinds that can turn into one another */
const isPicture = (k: unknown) => k === 'photo' || k === 'wanted' || k === 'missing'
/** Only what was sent changes; going to another board lets go of the strings */
function cleanCard(db: Database.Database, campaignId: number, body: Body, now: Partial<CardRow>) {
  const out: Body = {}
  if ('board_id' in body) {
    out.board_id = body.board_id === null ? null : boardRow(db, body.board_id).id
    if (out.board_id && boardRow(db, out.board_id).campaign_id !== campaignId) throw fail(400, 'That board belongs to another campaign')
  }
  if ('entity_id' in body && now.id) {
    out.entity_id = entityInCampaign(db, campaignId, body.entity_id)
    if (body.entity_id && !out.entity_id) throw fail(404, 'Entry not found')
    // Whose name and details it now would show: kept back until the DM shows them
    if (!now.title) out.show_name = 0
    if (!now.info) out.show_info = 0
  }
  if ('image' in body) out.image = fileOrNull(body.image)
  if ('title' in body) out.title = textOrNull(body.title, now.kind === 'note' ? 1000 : 120)
  if ('info' in body) out.info = typeof body.info === 'string' ? body.info.trim().slice(0, 400) : null
  if ('amount' in body) out.amount = textOrNull(body.amount, 60)
  // A photo can become a poster and back
  if ('kind' in body && now.id && isPicture(now.kind)) out.kind = CARD_KINDS.find(k => k === body.kind && isPicture(k)) ?? now.kind
  if ('head' in body) out.head = textOrNull(body.head, 40)
  if ('stamp' in body) out.stamp = textOrNull(body.stamp, 20)
  if ('caption' in body) out.caption = textOrNull(body.caption, 200)
  for (const c of ['color', 'pin'] as const) if (c in body) out[c] = colorOrNull(body[c])
  if ('w' in body) out.w = clamp(body.w, 5, 70, now.w ?? 16)
  if ('x' in body) out.x = clamp(body.x, -10, 98, now.x ?? 40)
  if ('y' in body) out.y = clamp(body.y, 0, 96, now.y ?? 20)
  if ('turn' in body) out.turn = clamp(body.turn, -45, 45, 0)
  if ('z' in body) out.z = Math.round(clamp(body.z, 0, 1e6, 0))
  for (const f of FLAGS) if (f in body) out[f] = body[f] ? 1 : 0
  return out
}

export function addPlayerCard(db: Database.Database, campaignId: number, body: Body): PlayerCard {
  const kind = CARD_KINDS.find(k => k === body.kind) ?? 'photo'
  const entity = entityInCampaign(db, campaignId, body.entity_id)
  if (body.entity_id && !entity) throw fail(404, 'Entry not found')
  const w = clamp(body.w, 5, 70, WIDTH[kind])
  const row: Body = { board_id: null, ...cleanCard(db, campaignId, { ...body, w }, { kind }), campaign_id: campaignId, kind, entity_id: kind === 'page' ? null : entity }
  if (kind === 'page') {
    const page = pageOf(db, campaignId, body.document_id)
    if (!page) throw fail(400, 'That page has no words to show')
    row.document_id = page.id
  }
  if (kind === 'photo' && !entity && !row.image) throw fail(400, 'A photo needs an entry or a picture')
  const on = db.prepare('SELECT x, y, w, z FROM player_board_items WHERE campaign_id = ? AND board_id IS ?').all(campaignId, row.board_id) as { x: number, y: number, w: number, z: number }[]
  if (row.board_id !== null && body.x === undefined) Object.assign(row, freeSpot(on, w))
  // Hung by hand, not by a machine
  if (body.turn === undefined) row.turn = [-2, 1.5, -1, 2.5, 0.8][on.length % 5]
  if (body.z === undefined) row.z = Math.max(0, ...on.map(c => c.z)) + 1
  const keys = Object.keys(row)
  const { lastInsertRowid } = db.prepare(`INSERT INTO player_board_items (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map(k => row[k]))
  markBoardPagesSeen(db, campaignId)
  return toCard(db, cardRow(db, lastInsertRowid))
}
export function changePlayerCard(db: Database.Database, id: unknown, body: Body): PlayerCard {
  const now = cardRow(db, id)
  const set = cleanCard(db, now.campaign_id, body, now)
  if ('board_id' in set && set.board_id !== now.board_id) {
    db.prepare('DELETE FROM player_board_strings WHERE a = ? OR b = ?').run(now.id, now.id)
    const on = db.prepare('SELECT x, y, w, z FROM player_board_items WHERE campaign_id = ? AND board_id IS ?').all(now.campaign_id, set.board_id) as { x: number, y: number, w: number, z: number }[]
    if (set.board_id !== null && !('x' in set)) Object.assign(set, freeSpot(on, now.w))
    if (!('z' in set)) set.z = Math.max(0, ...on.map(c => c.z)) + 1
  }
  const keys = Object.keys(set)
  if (keys.length) db.prepare(`UPDATE player_board_items SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map(k => set[k]), now.id)
  markBoardPagesSeen(db, now.campaign_id)
  return toCard(db, cardRow(db, now.id))
}
export function removePlayerCard(db: Database.Database, id: unknown) {
  db.prepare('DELETE FROM player_board_items WHERE id = ?').run(Number(id))
  return { ok: true }
}

export function addString(db: Database.Database, body: Body) {
  const [a, b] = [cardRow(db, body.a), cardRow(db, body.b)].sort((x, y) => x.id - y.id) as [CardRow, CardRow]
  if (a.id === b.id || !a.board_id || a.board_id !== b.board_id) throw fail(400, 'A string goes between two cards on the same board')
  db.prepare('INSERT OR IGNORE INTO player_board_strings (a, b, color) VALUES (?, ?, ?)').run(a.id, b.id, colorOrNull(body.color))
  return db.prepare('SELECT id, a, b, color FROM player_board_strings WHERE a = ? AND b = ?').get(a.id, b.id)
}
export function changeString(db: Database.Database, id: unknown, body: Body) {
  db.prepare('UPDATE player_board_strings SET color = ? WHERE id = ?').run(colorOrNull(body.color), Number(id))
  return { ok: true }
}
export function removeString(db: Database.Database, id: unknown) {
  db.prepare('DELETE FROM player_board_strings WHERE id = ?').run(Number(id))
  return { ok: true }
}

/**
 * The board as players may see it. Whatever is kept back never leaves the app: no hidden name,
 * no file name, no note that's only for the DM. Without a board: whatever is on the stream.
 */
export function shownBoard(db: Database.Database, campaignId: number | null, boardId: number | null): ShownBoard {
  const map: ShownBoard = { page: null, show: 'map', look: 'cork', ratio: WIDE, backdrop: null, quest: null, cards: [], strings: [] }
  const campaign = campaignId ?? (boardId ? boardRow(db, boardId).campaign_id : null)
  if (!campaign) return map
  map.ratio = frameRatio(db, campaign)
  if (!boardId) map.page = shownPage(db, campaign)
  const live = boardId ? { kind: 'board' as const, board_id: boardId } : liveBoard(db, campaign)
  if (!live) return map
  // Its goods are added on the way out (see display.ts)
  if (live.kind === 'shop') return { ...map, show: 'shop', quest: live.board_id }
  if (live.kind === 'quest') return { ...map, show: 'quest', quest: live.board_id }
  const board = boardRow(db, live.board_id)
  if (board.campaign_id !== campaign) return map
  const cards = (db.prepare(`${CARDS} AND c.board_id = ? AND c.only_me = 0 ORDER BY c.z, c.id`).all(board.id) as CardRow[]).map(r => toCard(db, r)).flatMap((c) => {
    const [name, image] = [cardName(c), cardImage(c)]
    if (!isShown(c)) return []
    return [{
      id: c.id, kind: c.kind, x: c.x, y: c.y, w: c.w, turn: c.turn, z: c.z, color: c.color, pin: c.pin, no_pin: c.no_pin, no_paper: c.no_paper,
      picture: image && c.show_picture ? pictureUrl('card', c.id, image) : null,
      shape: cardShape(c),
      // What a page is called stays with the DM, like everything that isn't its words
      name: c.kind === 'note' || (c.show_name && c.kind !== 'page') ? name : '',
      html: c.html ?? '',
      caption: c.kind === 'note' ? '' : c.caption ?? '',
      head: isPoster(c.kind) ? c.head ?? POSTER_WORDS[c.kind as keyof typeof POSTER_WORDS].head : '',
      stamp: isPoster(c.kind) ? c.stamp ?? '' : '',
      amount: c.show_amount ? c.amount ?? '' : '',
      info: c.show_info ? c.info ?? '' : '',
    }]
  })
  const there = new Set(cards.map(c => c.id))
  const strings = (db.prepare('SELECT s.a, s.b, s.color FROM player_board_strings s JOIN player_board_items c ON c.id = s.a WHERE c.board_id = ?').all(board.id) as ShownBoard['strings']).filter(s => there.has(s.a) && there.has(s.b))
  return { ...map, show: 'board', look: board.look, backdrop: board.image ? pictureUrl('board', board.id, board.image) : null, cards, strings }
}

/** An address that says nothing about the picture; the end changes when the picture does */
const pictureUrl = (of: 'card' | 'board', id: number, file: string) => `/display/player-picture?${of}=${id}&v=${createHash('sha256').update(file).digest('hex').slice(0, 8)}`
/** The file behind it, only while players may see it */
export function shownPicture(db: Database.Database, id: unknown): string | null {
  const row = db.prepare(`${CARDS} AND c.id = ? AND c.board_id IS NOT NULL AND c.show_picture = 1 AND c.only_me = 0`).get(Number(id)) as CardRow | undefined
  return row ? cardImage(row) : null
}
export function backdrop(db: Database.Database, id: unknown): string | null {
  return (db.prepare('SELECT image FROM player_boards WHERE id = ?').get(Number(id)) as { image: string | null } | undefined)?.image ?? null
}

export const FIND_KINDS = ['person', 'place', 'item', 'money', 'picture', 'page', 'other'] as const
export type FindKind = typeof FIND_KINDS[number]
export interface Found { key: string, kind: FindKind, name: string, sub: string, image: string | null, card: Partial<PlayerCard> }
const KIND_OF: Record<string, FindKind> = { NPC: 'person', Player: 'person', Location: 'place', Item: 'item' }

/** Everything that can go on a board. Nothing typed = what was worked on last. */
export function findForBoard(db: Database.Database, campaignId: number, query: string, only: FindKind | null, limit = 40): Found[] {
  const q = normalizeText(query.trim())
  const words = q.split(/\s+/).filter(Boolean)
  const out: (Found & { rank: number })[] = []
  const add = (f: Found, extra = '') => {
    const name = normalizeText(f.name)
    const all = `${name} ${normalizeText(extra)}`
    if (!words.every(w => all.includes(w))) return
    out.push({ ...f, rank: !q ? 0 : name.startsWith(q) ? 0 : name.split(/\s+/).some(w => w.startsWith(words[0]!)) ? 1 : name.includes(q) ? 2 : 3 })
  }
  const all = <T>(sql: string) => db.prepare(sql).all({ c: campaignId }) as T[]
  const money = (key: string, amount: string, sub: string) => ({ key, kind: 'money' as const, name: amount, sub, image: null, card: { kind: 'money' as const, amount } })

  if (!only || only === 'money') {
    if (isMoney(query)) out.push({ ...money('typed', query.trim(), ''), rank: -1 })
    if (q || only) {
      for (const r of all<{ id: number, name: string, reward: string }>(`
        SELECT e.id, e.name, json_extract(e.metadata, '$.reward') AS reward FROM entities e JOIN entity_types t ON t.id = e.type_id
        WHERE e.campaign_id = @c AND t.name = 'Quest' AND e.deleted_at IS NULL AND json_valid(e.metadata) AND COALESCE(json_extract(e.metadata, '$.reward'), '') != '' ORDER BY e.updated_at DESC`)) add(money(`quest-${r.id}`, String(r.reward).slice(0, 60), r.name), r.name)
      for (const r of all<{ id: number, title: string, reward: string }>('SELECT c.id, c.title, c.reward FROM board_cards c JOIN boards b ON b.id = c.board_id WHERE b.campaign_id = @c AND COALESCE(c.reward, \'\') != \'\' ORDER BY c.id DESC')) add(money(`card-${r.id}`, r.reward.slice(0, 60), r.title), r.title)
    }
  }
  if (only === 'page' || (!only && q)) {
    for (const d of all<{ id: number, title: string, of: string, image: string | null }>(`
      SELECT d.id, d.title, e.name AS of, e.image_url AS image FROM entity_documents d JOIN entities e ON e.id = d.entity_id
      WHERE e.campaign_id = @c AND e.deleted_at IS NULL AND COALESCE(d.file_type, 'markdown') != 'pdf' AND TRIM(COALESCE(d.content, '')) != ''
        AND COALESCE(d.document_type, '') != 'character_sheet' ORDER BY d.updated_at DESC, d.id DESC`)) add({ key: `page-${d.id}`, kind: 'page', name: d.title, sub: d.of, image: null, card: { kind: 'page', document_id: d.id } }, d.of)
  }
  if (only !== 'money' && only !== 'picture' && only !== 'page') {
    for (const e of all<{ id: number, name: string, type: string, image: string | null }>(`
      SELECT e.id, e.name, t.name AS type, e.image_url AS image FROM entities e JOIN entity_types t ON t.id = e.type_id
      WHERE e.campaign_id = @c AND e.deleted_at IS NULL AND e.archived_at IS NULL ORDER BY e.updated_at DESC, e.id DESC`)) {
      const kind = KIND_OF[e.type] ?? 'other'
      if (!only || only === kind) add({ key: `entity-${e.id}`, kind, name: e.name, sub: e.type, image: e.image, card: { kind: 'photo', entity_id: e.id } })
    }
  }
  if (only === 'picture' || (!only && q)) {
    const seen = new Set<string>()
    for (const p of all<{ image: string, name: string, of: string }>(`
      SELECT * FROM (
        SELECT i.image_url AS image, COALESCE(NULLIF(i.caption, ''), e.name) AS name, e.name AS of, i.id AS n FROM entity_images i JOIN entities e ON e.id = i.entity_id WHERE e.campaign_id = @c AND e.deleted_at IS NULL
        UNION ALL SELECT i.image_url, COALESCE(NULLIF(i.caption, ''), s.title), s.title, i.id FROM session_images i JOIN sessions s ON s.id = i.session_id WHERE s.campaign_id = @c AND s.deleted_at IS NULL
        UNION ALL SELECT m.image_url, m.name, 'Map', m.id FROM campaign_maps m WHERE m.campaign_id = @c AND m.deleted_at IS NULL
        UNION ALL SELECT c.image, COALESCE(c.title, ''), '', c.id FROM player_board_items c WHERE c.campaign_id = @c AND c.image IS NOT NULL
      ) ORDER BY n DESC`)) {
      if (seen.has(p.image) || !fileOrNull(p.image)) continue
      seen.add(p.image)
      // The entry itself already brings its main picture along
      if (only || p.name !== p.of) add({ key: `picture-${p.image}`, kind: 'picture', name: p.name, sub: p.of === p.name ? '' : p.of, image: p.image, card: { kind: 'photo', image: p.image, title: p.name || null } }, p.of)
    }
  }
  return out.sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ rank: _r, ...f }) => f)
}
