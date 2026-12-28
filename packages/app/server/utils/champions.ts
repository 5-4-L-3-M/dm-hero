import { extname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import type Database from 'better-sqlite3'
import { getUploadPath } from './paths'
import { cleanIds } from '../../types/bigWorld'
import { VEIL_MAX, cleanSteps, cleanWays, keepUnsent, type ChampionData, type ChampionPath, type God, type Goal, type GodHold, type Song, type Veil } from '../../types/champions'

type Body = Record<string, unknown>

function parse(raw: unknown): unknown {
  try {
    return JSON.parse(String(raw))
  }
  catch {
    return null
  }
}
const notFound = () => createError({ statusCode: 404, message: 'Not found' })
const whole = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v)) || 0))

export function getChampionData(db: Database.Database, campaignId: number): ChampionData {
  const gods = db.prepare(`
    SELECT g.id, g.name, g.domain, g.wants, g.color, g.icon, g.image_url, e.id AS entity_id, e.name AS entity_name, t.name AS entity_type, g.sort_order
    FROM gods g LEFT JOIN entities e ON e.id = g.entity_id AND e.deleted_at IS NULL LEFT JOIN entity_types t ON t.id = e.type_id
    WHERE g.campaign_id = ? ORDER BY g.sort_order, g.id
  `).all(campaignId) as God[]
  const paths = (db.prepare('SELECT * FROM champion_paths WHERE campaign_id = ?').all(campaignId) as Array<Body>).map(readPath)
  const goals = (db.prepare('SELECT id, player_id, title, why, ends, done, ways, sort_order FROM champion_goals WHERE campaign_id = ? ORDER BY done, sort_order, id').all(campaignId) as Array<Omit<Goal, 'ways' | 'done'> & { ways: string, done: number }>)
    .map(g => ({ ...g, done: !!g.done, ways: cleanWays(parse(g.ways)) }))
  const holds = (db.prepare(`
    SELECT h.god_id, h.entity_id, h.strength, h.secret FROM god_holds h
    JOIN gods g ON g.id = h.god_id JOIN entities e ON e.id = h.entity_id AND e.deleted_at IS NULL
    WHERE g.campaign_id = ? ORDER BY h.strength DESC, g.sort_order
  `).all(campaignId) as Array<Omit<GodHold, 'secret'> & { secret: number }>).map(h => ({ ...h, secret: !!h.secret }))
  const veils = db.prepare('SELECT v.entity_id, v.thin FROM veils v JOIN entities e ON e.id = v.entity_id WHERE e.campaign_id = ? AND e.deleted_at IS NULL').all(campaignId) as Veil[]
  const songs = (db.prepare('SELECT id, title, words, link, entity_ids, sort_order FROM songs WHERE campaign_id = ? ORDER BY sort_order, id').all(campaignId) as Array<Omit<Song, 'entity_ids'> & { entity_ids: string }>)
    .map(s => ({ ...s, entity_ids: cleanIds(parse(s.entity_ids)) }))
  return { gods, paths, goals, holds, veils, songs }
}

function readPath(r: Body): ChampionPath {
  const steps = cleanSteps(parse(r.steps))
  return { player_id: Number(r.player_id), god_id: r.god_id ? Number(r.god_id) : null, covered: !!r.covered, steps, at: whole(r.at, steps.length) }
}

function campaignOf(db: Database.Database, entityId: unknown): number {
  const row = db.prepare('SELECT campaign_id FROM entities WHERE id = ? AND deleted_at IS NULL').get(Number(entityId)) as { campaign_id: number } | undefined
  if (!row) throw notFound()
  return row.campaign_id
}
/** The player's id, when it is a player of this campaign */
export function requirePlayer(db: Database.Database, campaignId: number, id: unknown): number {
  const row = db.prepare(`
    SELECT e.id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player' WHERE e.id = ? AND e.campaign_id = ? AND e.deleted_at IS NULL
  `).get(Number(id), campaignId) as { id: number } | undefined
  if (!row) throw notFound()
  return row.id
}
function requireGod(db: Database.Database, campaignId: number, id: unknown): number {
  const row = db.prepare('SELECT id FROM gods WHERE id = ? AND campaign_id = ?').get(Number(id), campaignId) as { id: number } | undefined
  if (!row) throw notFound()
  return row.id
}

/** Start or change a champion's track; what isn't sent stays */
export function setPath(db: Database.Database, body: Body): ChampionPath {
  const campaignId = campaignOf(db, body.player_id)
  const player = requirePlayer(db, campaignId, body.player_id)
  const saved = db.prepare('SELECT * FROM champion_paths WHERE player_id = ?').get(player) as Body | undefined
  const path = readPath(saved ?? { player_id: player })
  if (body.god_id !== undefined) path.god_id = body.god_id ? requireGod(db, campaignId, body.god_id) : null
  if (body.covered !== undefined) path.covered = !!body.covered
  if (body.steps !== undefined) path.steps = cleanSteps(keepUnsent(body.steps, path.steps))
  path.at = whole(body.at ?? path.at, path.steps.length)
  db.prepare(`
    INSERT INTO champion_paths (player_id, campaign_id, god_id, covered, steps, at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(player_id) DO UPDATE SET god_id = excluded.god_id, covered = excluded.covered, steps = excluded.steps, at = excluded.at
  `).run(player, campaignId, path.god_id, path.covered ? 1 : 0, JSON.stringify(path.steps), path.at)
  return path
}

export function setHold(db: Database.Database, body: Body): { ok: true } {
  const campaignId = campaignOf(db, body.entity_id)
  const god = requireGod(db, campaignId, body.god_id)
  const strength = whole(body.strength, 3)
  if (!strength) db.prepare('DELETE FROM god_holds WHERE god_id = ? AND entity_id = ?').run(god, Number(body.entity_id))
  else {
    // Whether it's a secret stays as it was unless it's sent
    db.prepare(`
      INSERT INTO god_holds (god_id, entity_id, strength, secret) VALUES (@god, @entity, @strength, COALESCE(@secret, 0))
      ON CONFLICT(god_id, entity_id) DO UPDATE SET strength = excluded.strength, secret = COALESCE(@secret, secret)
    `).run({ god, entity: Number(body.entity_id), strength, secret: body.secret === undefined ? null : body.secret ? 1 : 0 })
  }
  return { ok: true }
}

export function setVeil(db: Database.Database, body: Body): { ok: true } {
  campaignOf(db, body.entity_id)
  if (body.thin === null || body.thin === undefined) db.prepare('DELETE FROM veils WHERE entity_id = ?').run(Number(body.entity_id))
  else db.prepare('INSERT INTO veils (entity_id, thin) VALUES (?, ?) ON CONFLICT(entity_id) DO UPDATE SET thin = excluded.thin').run(Number(body.entity_id), whole(body.thin, VEIL_MAX))
  return { ok: true }
}

/** A god's own symbol */
export async function saveSymbol(db: Database.Database, godId: number, file: { filename?: string, data: Buffer } | undefined): Promise<{ image_url: string }> {
  const ext = extname(file?.filename ?? '').toLowerCase()
  if (!file || !['.png', '.webp', '.jpg', '.jpeg', '.gif'].includes(ext)) throw createError({ statusCode: 400, message: 'Send a PNG, WebP, JPG or GIF' })
  if (file.data.length > 10 * 1024 * 1024) throw createError({ statusCode: 400, message: 'That image is over 10 MB' })
  const name = `${Date.now()}-${randomUUID()}${ext}`
  await mkdir(getUploadPath(), { recursive: true })
  await writeFile(join(getUploadPath(), name), file.data)
  db.prepare('UPDATE gods SET image_url = ? WHERE id = ?').run(name, godId)
  return { image_url: name }
}
