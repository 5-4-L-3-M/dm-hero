import type { CombatResources } from '../../types/encounter'
import { getDb } from '../utils/db'
import { settleForm } from '../utils/formSwitch'
import { changePartyStatus, getPartyStatus } from '../utils/partyStatus'

/**
 * GET   /api/players/status?campaignId=1  → every PC's HP, conditions, spell slots and limited uses right now
 * PATCH /api/players/status { entityId, current_hp?, temp_hp?, inspiration? (0-2), off_stream?, conditions?, resources? }  → only the fields sent change
 * over: damage past 0; when a form's own bar runs out it comes off the HP they turn back with.
 * While a PC is in the running fight, both read and write the fight's numbers.
 * resources: { slots: { "1": { max, used } }, uses: { "Wild Shape": { max, used } } }; null = back to the class defaults.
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
    const body = await readBody<{ entityId: number, current_hp?: number | null, temp_hp?: number | null, inspiration?: number, off_stream?: boolean, conditions?: string[], resources?: CombatResources | null, over?: number }>(event)
    const entityId = Number(body?.entityId)
    const pc = db.prepare(`
      SELECT e.id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
      WHERE e.id = ? AND e.deleted_at IS NULL
    `).get(entityId)
    if (!pc) throw createError({ statusCode: 404, message: 'Player not found' })
    if (body.conditions !== undefined && !Array.isArray(body.conditions)) {
      throw createError({ statusCode: 400, message: 'conditions must be a list' })
    }
    if (body.off_stream !== undefined && typeof body.off_stream !== 'boolean') {
      throw createError({ statusCode: 400, message: 'off_stream must be true or false' })
    }
    for (const k of ['current_hp', 'temp_hp', 'inspiration'] as const) {
      if (body[k] != null && !Number.isFinite(Number(body[k]))) throw createError({ statusCode: 400, message: `${k} must be a number` })
    }
    const num = (v: number | null | undefined) => (v == null ? v : Number(v))
    changePartyStatus(db, entityId, { current_hp: num(body.current_hp), temp_hp: num(body.temp_hp), inspiration: body.inspiration, off_stream: body.off_stream, conditions: body.conditions, resources: body.resources })
    if (body.current_hp != null) settleForm(db, entityId, body.over)
    return { ok: true }
  }
})
