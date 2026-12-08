import { loadParticipants } from '../../../utils/encounterParticipants'
import { getDb } from '../../../utils/db'

export default defineEventHandler((event) => {
  const db = getDb()
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'Encounter ID is required',
    })
  }

  const encounter = db
    .prepare(
      `
    SELECT
      id, campaign_id, session_id, name, status, round, current_turn_index,
      created_at, updated_at, finished_at, notepad, guided, combat_log
    FROM encounters
    WHERE id = ? AND deleted_at IS NULL
  `,
    )
    .get(id)

  if (!encounter) {
    throw createError({
      statusCode: 404,
      message: 'Encounter not found',
    })
  }

  const participants = loadParticipants(db, id)

  const e = encounter as Record<string, unknown>
  let combatLog: unknown[] = []
  try {
    combatLog = e.combat_log ? JSON.parse(String(e.combat_log)) : []
  }
  catch {
    combatLog = []
  }
  return { ...e, combat_log: Array.isArray(combatLog) ? combatLog.filter(x => x && typeof x === 'object') : [], participants }
})
