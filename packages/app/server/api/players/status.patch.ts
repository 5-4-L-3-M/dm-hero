import { getDb } from '../../utils/db'
import { setPartyStatus } from '../../utils/partyStatus'

/** PATCH /api/players/status { entityId, current_hp?, temp_hp?, conditions? } — only the fields sent change */
export default defineEventHandler(async (event) => {
  const body = await readBody<{ entityId: number, current_hp?: number | null, temp_hp?: number | null, conditions?: string[] }>(event)
  const db = getDb()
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
})
