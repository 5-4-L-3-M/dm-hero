import { getDb } from '../utils/db'
import { getPartyStatus, setPartyStatus } from '../utils/partyStatus'

/**
 * GET   /api/players/status?campaignId=1  → every PC's HP and conditions between fights
 * PATCH /api/players/status { entityId, current_hp?, temp_hp?, conditions? }  → only the fields sent change
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
export default defineEventHandler(async (event) => {
  if (event.path.split('?')[0] !== '/api/players/status') return
  const db = getDb()

  if (event.method === 'GET') {
    const campaignId = Number(getQuery(event).campaignId)
    if (!Number.isInteger(campaignId) || campaignId <= 0) {
      throw createError({ statusCode: 400, message: 'campaignId is required' })
    }
    return getPartyStatus(db, campaignId)
  }

  if (event.method === 'PATCH') {
    const body = await readBody<{ entityId: number, current_hp?: number | null, temp_hp?: number | null, conditions?: string[] }>(event)
    const entityId = Number(body?.entityId)
    const pc = db.prepare(`
      SELECT e.id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
      WHERE e.id = ? AND e.deleted_at IS NULL
    `).get(entityId)
    if (!pc) throw createError({ statusCode: 404, message: 'Player not found' })
    if (body.conditions !== undefined && !Array.isArray(body.conditions)) {
      throw createError({ statusCode: 400, message: 'conditions must be a list' })
    }
    setPartyStatus(db, entityId, { current_hp: body.current_hp, temp_hp: body.temp_hp, conditions: body.conditions })
    return { ok: true }
  }
})
