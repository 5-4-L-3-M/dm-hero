import { getDb } from '../utils/db'
import { displayWorld } from '../utils/displayWorld'
import { changeNow, type NowPatch } from '../utils/now'

/**
 * Where and when the party is, for the party bar (the stream shows the same):
 * GET   /api/now?campaignId=1  → { place, date, time, weather, moons }
 * PATCH /api/now { campaignId, time?, weather?: { type, temperature? }, days?, place? }
 *       time: dawn | morning | midday | afternoon | dusk | night | null; days: +1 = next day; place: id of a location
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
export default defineEventHandler(async (event) => {
  if (event.path.split('?')[0] !== '/api/now') return
  const db = getDb()
  const body = event.method === 'PATCH' ? await readBody<NowPatch & { campaignId: number }>(event) : null
  const campaignId = Number(body ? body.campaignId : getQuery(event).campaignId)
  if (!db.prepare('SELECT 1 FROM campaigns WHERE id = ?').get(campaignId)) {
    throw createError({ statusCode: 400, message: 'campaignId is required' })
  }
  return body ? changeNow(db, campaignId, body) : displayWorld(db, campaignId)
})
