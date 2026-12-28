import type Database from 'better-sqlite3'
import { entityInCampaign, requireCampaign } from './storyBoard'
import { fileOrNull } from './playerBoards'
import { getWorldBooks } from './worldBooks'
import { getChampionData, requirePlayer } from './champions'
import { cleanHex, oneOf } from '../../types/story'
import {
  CARD_STATES, DECISION_STATES, HARVEST_KINDS, HARVEST_STATES, MARKS, MARK_TARGETS,
  cleanClues, cleanIds, cleanKnows, cleanNear,
  type BigWorld, type Board, type BoardCard, type Decision, type HarvestItem, type MarkRow, type MarkTarget, type Truth,
} from '../../types/bigWorld'
import { cleanLink, cleanWays, keepUnsent } from '../../types/champions'

type Body = Record<string, unknown>
type Row = Record<string, unknown> & { id: number, campaign_id: number }
export type WorldTable = 'boards' | 'board_cards' | 'truths' | 'decisions' | 'harvest' | 'gods' | 'champion_goals' | 'songs'
/** The column a row can't do without */
const NAME: Record<WorldTable, string> = { boards: 'name', board_cards: 'title', truths: 'title', decisions: 'question', harvest: 'text', gods: 'name', champion_goals: 'title', songs: 'title' }
const ORDERED: WorldTable[] = ['boards', 'board_cards', 'truths', 'gods', 'champion_goals', 'songs']

function parse(raw: unknown): unknown {
  try {
    return JSON.parse(String(raw))
  }
  catch {
    return null
  }
}
const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)
const LINK = 'e.name AS entity_name, et.name AS entity_type'
const JOIN = 'LEFT JOIN entities e ON e.id = x.entity_id AND e.deleted_at IS NULL LEFT JOIN entity_types et ON et.id = e.type_id'

export function getBigWorld(db: Database.Database, campaignId: number): BigWorld {
  const cards = db.prepare(`
    SELECT x.id, x.board_id, x.title, x.body, x.reward, x.state, x.entity_id, x.sort_order, x.image, COALESCE(x.image, e.image_url) AS image_url, ${LINK}
    FROM board_cards x JOIN boards b ON b.id = x.board_id ${JOIN}
    WHERE b.campaign_id = ? ORDER BY x.sort_order, x.id
  `).all(campaignId) as BoardCard[]
  const boards = (db.prepare('SELECT id, name, icon, color, for_players, sort_order FROM boards WHERE campaign_id = ? ORDER BY sort_order, id').all(campaignId) as Array<Omit<Board, 'cards'>>)
    .map(b => ({ ...b, for_players: !!b.for_players, cards: cards.filter(c => c.board_id === b.id) }))
  const truths = (db.prepare('SELECT * FROM truths WHERE campaign_id = ? ORDER BY revealed, sort_order, id').all(campaignId) as Row[]).map(readTruth)
  const marks = db.prepare('SELECT target, target_id, state, source, updated_at FROM marks WHERE campaign_id = ?').all(campaignId) as MarkRow[]
  const decisions = (db.prepare(`
    SELECT x.id, x.question, x.options, x.answer, x.state, x.entity_id, x.created_at, ${LINK}
    FROM decisions x ${JOIN} WHERE x.campaign_id = ? ORDER BY x.id DESC
  `).all(campaignId) as Array<Omit<Decision, 'options'> & { options: string }>)
    .map(d => ({ ...d, options: (parse(d.options) as string[] | null) ?? [] }))
  const harvest = db.prepare(`
    SELECT x.id, x.session_id, s.session_number, x.text, x.kind, x.state, x.entity_id, ${LINK}
    FROM harvest x ${JOIN} LEFT JOIN sessions s ON s.id = x.session_id
    WHERE x.campaign_id = ? ORDER BY x.id DESC
  `).all(campaignId) as HarvestItem[]
  return { boards, books: getWorldBooks(db, campaignId), truths, marks, decisions, harvest, ...getChampionData(db, campaignId) }
}

function readTruth(r: Row): Truth {
  return {
    id: r.id,
    title: String(r.title),
    truth: String(r.truth),
    cover: String(r.cover),
    needed: Number(r.needed),
    revealed: !!r.revealed,
    knows: cleanKnows(parse(r.knows)),
    clues: cleanClues(parse(r.clues)),
    near: cleanNear(parse(r.near)),
    entity_ids: cleanIds(parse(r.entity_ids)),
    sort_order: Number(r.sort_order),
  }
}

export function requireWorldRow(db: Database.Database, table: WorldTable, id: unknown): Row {
  const row = (table === 'board_cards'
    ? db.prepare('SELECT x.*, b.campaign_id FROM board_cards x JOIN boards b ON b.id = x.board_id WHERE x.id = ?').get(Number(id))
    : db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(Number(id))) as Row | undefined
  if (!row) throw createError({ statusCode: 404, message: 'Not found' })
  return row
}

/** The columns a request may set, cleaned; anything not sent stays as it is */
function fields(db: Database.Database, table: WorldTable, campaignId: number, b: Body): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const set = (key: string, clean: (v: unknown) => unknown) => {
    if (b[key] !== undefined) out[key] = clean(b[key])
  }
  const entity = (v: unknown) => entityInCampaign(db, campaignId, v)
  const order = (v: unknown) => Math.round(Number(v)) || 0
  switch (table) {
    case 'boards':
      set('name', v => str(v, 60))
      set('icon', v => (/^mdi-[a-z0-9-]+$/.test(String(v)) ? v : 'mdi-bulletin-board'))
      set('color', v => cleanHex(v) ?? '#d19a2a')
      set('for_players', v => (v ? 1 : 0))
      set('sort_order', order)
      break
    case 'board_cards':
      set('title', v => str(v, 200))
      set('body', v => str(v, 10000))
      set('reward', v => str(v, 200) || null)
      set('state', v => oneOf(CARD_STATES, v, 'open'))
      set('entity_id', entity)
      set('image', fileOrNull)
      set('sort_order', order)
      if (b.board_id !== undefined) {
        const board = requireWorldRow(db, 'boards', b.board_id)
        if (board.campaign_id !== campaignId) throw createError({ statusCode: 400, message: 'Wrong campaign' })
        out.board_id = board.id
      }
      break
    case 'truths':
      set('title', v => str(v, 200))
      set('truth', v => str(v, 10000))
      set('cover', v => str(v, 10000))
      set('needed', v => Math.max(0, Math.min(20, Math.round(Number(v)) || 0)))
      set('revealed', v => (v ? 1 : 0))
      set('knows', v => JSON.stringify(cleanKnows(v)))
      set('clues', v => JSON.stringify(cleanClues(v)))
      set('near', v => JSON.stringify(cleanNear(v)))
      set('entity_ids', v => JSON.stringify(cleanIds(v).filter(entity)))
      set('sort_order', order)
      break
    case 'decisions':
      set('question', v => str(v, 500))
      set('options', v => JSON.stringify((Array.isArray(v) ? v : []).map(o => str(o, 200)).filter(Boolean).slice(0, 6)))
      set('answer', v => str(v, 1000) || null)
      set('state', v => oneOf(DECISION_STATES, v, 'open'))
      set('entity_id', entity)
      break
    case 'harvest':
      set('text', v => str(v, 2000))
      set('kind', v => oneOf(HARVEST_KINDS, v, 'new'))
      set('state', v => oneOf(HARVEST_STATES, v, 'new'))
      set('entity_id', entity)
      set('session_id', v => (db.prepare('SELECT id FROM sessions WHERE id = ? AND campaign_id = ?').get(Number(v), campaignId) as { id: number } | undefined)?.id ?? null)
      break
    case 'gods':
      set('name', v => str(v, 80))
      set('domain', v => str(v, 80))
      set('wants', v => str(v, 4000))
      set('color', v => cleanHex(v) ?? '#d19a2a')
      set('icon', v => (/^[a-z0-9-]{1,60}$/.test(String(v)) ? v : 'sparkles'))
      if (b.image_url === null) out.image_url = null
      set('entity_id', entity)
      set('sort_order', order)
      break
    case 'champion_goals':
      if (b.player_id !== undefined) out.player_id = requirePlayer(db, campaignId, b.player_id)
      set('title', v => str(v, 200))
      set('done', v => (v ? 1 : 0))
      set('why', v => str(v, 20000))
      set('ends', v => str(v, 20000))
      set('ways', v => JSON.stringify(cleanWays(v).map((w) => {
        const place = entity(w.place_id)
        const links = (w.links ?? []).filter(entity)
        const beats = (w.beats ?? []).filter(b => db.prepare('SELECT 1 FROM story_beats WHERE id = ? AND campaign_id = ?').get(b, campaignId))
        return { ...w, entity_id: entity(w.entity_id), place_id: place ?? undefined, links: links.length ? links : undefined, beats: beats.length ? beats : undefined }
      })))
      set('sort_order', order)
      break
    case 'songs':
      set('title', v => str(v, 200))
      set('words', v => String(v ?? '').slice(0, 20000))
      set('link', cleanLink)
      set('entity_ids', v => JSON.stringify(cleanIds(v).filter(entity)))
      set('sort_order', order)
  }
  const name = NAME[table]
  if (out[name] === '') throw createError({ statusCode: 400, message: `${name} is required` })
  return out
}

export function addWorldRow(db: Database.Database, table: WorldTable, body: Body): number {
  const campaignId = table === 'board_cards' ? requireWorldRow(db, 'boards', body.board_id).campaign_id : requireCampaign(db, body.campaignId)
  const row = fields(db, table, campaignId, body)
  const name = NAME[table]
  if (!row[name]) throw createError({ statusCode: 400, message: `${name} is required` })
  if (table === 'champion_goals' && !row.player_id) throw createError({ statusCode: 400, message: 'player_id is required' })
  if (table !== 'board_cards') row.campaign_id = campaignId
  if (ORDERED.includes(table) && row.sort_order === undefined) {
    const [col, of] = table === 'board_cards' ? ['board_id', row.board_id] : ['campaign_id', campaignId]
    row.sort_order = (db.prepare(`SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM ${table} WHERE ${col} = ?`).get(of) as { n: number }).n
  }
  const keys = Object.keys(row)
  return Number(db.prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...Object.values(row)).lastInsertRowid)
}

export function changeWorldRow(db: Database.Database, table: WorldTable, id: unknown, body: Body) {
  const now = requireWorldRow(db, table, id)
  if (table === 'champion_goals' && body.ways !== undefined) {
    const { ways } = db.prepare('SELECT ways FROM champion_goals WHERE id = ?').get(now.id) as { ways: string }
    body = { ...body, ways: keepUnsent(body.ways, cleanWays(parse(ways)), (a, b) => String(a.text ?? '').trim() === b.text && a.kind === b.kind) }
  }
  const row = fields(db, table, now.campaign_id, body)
  const keys = Object.keys(row)
  if (keys.length) db.prepare(`UPDATE ${table} SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE id = ?`).run(...Object.values(row), now.id)
}

/** Which campaign a marked thing belongs to (404 when it isn't there) */
function markCampaign(db: Database.Database, target: MarkTarget, id: number): number {
  const table = { entity: 'entities', beat: 'story_beats', cluster: 'story_clusters', truth: 'truths' }[target]
  const row = db.prepare(`SELECT campaign_id FROM ${table} WHERE id = ?`).get(id) as { campaign_id: number } | undefined
  if (!row) throw createError({ statusCode: 404, message: 'Not found' })
  return row.campaign_id
}

export function setMark(db: Database.Database, body: Body): { ok: true } {
  const target = oneOf(MARK_TARGETS, body.target, 'entity')
  const id = Number(body.id)
  const campaignId = markCampaign(db, target, id)
  if (!body.state) db.prepare('DELETE FROM marks WHERE target = ? AND target_id = ?').run(target, id)
  else {
    db.prepare(`
      INSERT INTO marks (campaign_id, target, target_id, state, source) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(target, target_id) DO UPDATE SET state = excluded.state, source = excluded.source, updated_at = CURRENT_TIMESTAMP
    `).run(campaignId, target, id, oneOf(MARKS, body.state, 'canon'), str(body.source, 200) || null)
  }
  return { ok: true }
}

export function isLocked(db: Database.Database, target: MarkTarget, id: number): boolean {
  return !!db.prepare('SELECT 1 FROM marks WHERE target = ? AND target_id = ? AND state = \'locked\'').get(target, id)
}

/** Paths that change one marked thing. Everything an entry's text lives behind is an entity path. */
const LOCKABLE: Array<[RegExp, MarkTarget]> = [
  [/^\/api\/(?:npcs|locations|items|factions|lore|players|entities|quests|cards)\/(\d+)(?:\/|$)/, 'entity'],
  [/^\/api\/story\/beats\/(\d+)$/, 'beat'],
  [/^\/api\/story\/clusters\/(\d+)$/, 'cluster'],
  [/^\/api\/world\/truths\/(\d+)$/, 'truth'],
]
/** What a request would change, when that thing can carry a lock */
export function lockTarget(path: string): { target: MarkTarget, id: number } | null {
  for (const [re, target] of LOCKABLE) {
    const m = path.match(re)
    if (m) return { target, id: Number(m[1]) }
  }
  return null
}

/** A board marked "for players", as the stream may see it (never who the card is really about) */
export function playerBoard(db: Database.Database, campaignId: number | null, boardId: number | null) {
  const b = db.prepare(`
    SELECT id, name, color FROM boards WHERE for_players = 1 ${boardId ? 'AND id = ?' : ''} ${campaignId ? 'AND campaign_id = ?' : ''} ORDER BY sort_order, id LIMIT 1
  `).get(...[boardId, campaignId].filter(Boolean)) as { id: number, name: string, color: string } | undefined
  if (!b) return { active: false, name: '', color: '', cards: [] }
  const cards = db.prepare(`
    SELECT c.id, c.title, c.body, c.reward, c.state, COALESCE(c.image, e.image_url) AS image
    FROM board_cards c LEFT JOIN entities e ON e.id = c.entity_id AND e.deleted_at IS NULL
    WHERE c.board_id = ? AND c.state != 'done' ORDER BY c.sort_order, c.id
  `).all(b.id)
  return { active: true, name: b.name, color: b.color, cards }
}
