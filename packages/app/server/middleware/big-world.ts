import type { H3Event } from 'h3'
import { getDb } from '../utils/db'
import { addWorldRow, changeWorldRow, getBigWorld, isLocked, lockTarget, requireWorldRow, setMark, type WorldTable } from '../utils/bigWorld'
import { saveSymbol, setHold, setPath, setVeil } from '../utils/champions'
import { requireCampaign } from '../utils/storyBoard'
import { dispatchSubRoute, type SubRoutes } from '../utils/subRouter'

/**
 * Boards, truth cards, canon marks, decisions and the improv harvest.
 *
 * GET  /api/world?campaignId                → { boards (with cards), truths, marks, decisions, harvest }
 * POST /api/world/boards|cards|truths|decisions|harvest; PATCH / DELETE …/:id
 * PUT  /api/world/marks { target, id, state, source? }   (state empty = no mark)
 * Champions and gods, the same way: …/gods|goals|songs, …/:id
 * POST /api/world/gods/:id/symbol (image file)
 * PUT  /api/world/paths { player_id, god_id?, covered?, steps?, at? }
 * PUT  /api/world/holds { god_id, entity_id, strength (0 = let go), secret? }
 * PUT  /api/world/veils { entity_id, thin (null = as the place around it) }
 *
 * Also the lock itself: Claude and the connector can't change something the DM
 * locked. The DM's own screens always can.
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
const bodyOf = async (event: H3Event) => (await readBody<Record<string, unknown>>(event)) ?? {}
const id = (event: H3Event) => getRouterParam(event, 'id')

const TABLES: Record<string, WorldTable> = { boards: 'boards', cards: 'board_cards', truths: 'truths', decisions: 'decisions', harvest: 'harvest', gods: 'gods', goals: 'champion_goals', songs: 'songs' }
const routes: SubRoutes = {
  '': { GET: defineEventHandler(event => getBigWorld(getDb(), requireCampaign(getDb(), getQuery(event).campaignId))) },
  'marks': { PUT: defineEventHandler(async event => setMark(getDb(), await bodyOf(event))) },
  'paths': { PUT: defineEventHandler(async event => setPath(getDb(), await bodyOf(event))) },
  'holds': { PUT: defineEventHandler(async event => setHold(getDb(), await bodyOf(event))) },
  'veils': { PUT: defineEventHandler(async event => setVeil(getDb(), await bodyOf(event))) },
  'gods/:id/symbol': { POST: defineEventHandler(async event => saveSymbol(getDb(), requireWorldRow(getDb(), 'gods', id(event)).id, (await readMultipartFormData(event))?.find(f => f.data?.length))) },
}
for (const [path, table] of Object.entries(TABLES)) {
  routes[path] = { POST: defineEventHandler(async event => ({ id: addWorldRow(getDb(), table, await bodyOf(event)) })) }
  routes[`${path}/:id`] = {
    PATCH: defineEventHandler(async (event) => {
      changeWorldRow(getDb(), table, id(event), await bodyOf(event))
      return { ok: true }
    }),
    DELETE: defineEventHandler((event) => {
      const row = requireWorldRow(getDb(), table, id(event))
      getDb().prepare(`DELETE FROM ${table} WHERE id = ?`).run(row.id)
      if (table === 'truths') getDb().prepare('DELETE FROM marks WHERE target = \'truth\' AND target_id = ?').run(row.id)
      return { ok: true }
    }),
  }
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  if (!path.startsWith('/api/')) return
  if (event.method !== 'GET' && getHeader(event, 'x-dm-hero-client') === 'connector') {
    const hit = lockTarget(path)
    if (hit && isLocked(getDb(), hit.target, hit.id)) {
      throw createError({ statusCode: 423, message: 'The DM locked this. Ask them to change it or unlock it in DM Hero.' })
    }
  }
  if (/^\/api\/world(?:\/|$)/.test(path)) return dispatchSubRoute(event, routes, path.slice(10))
})
