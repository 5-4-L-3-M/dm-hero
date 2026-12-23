import { getDb } from '../../../utils/db'
import { bringPartyStatusToEncounter, keepPartyStatusFromEncounter } from '../../../utils/partyStatus'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const id = getRouterParam(event, 'id')
  const body = (await readBody(event)) ?? {}

  if (!id) {
    throw createError({
      statusCode: 400,
      message: 'Encounter ID is required',
    })
  }

  // Only the fields sent are changed (sending just a status no longer clears the session link)
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k)
  const sets: string[] = []
  const params: unknown[] = []
  const set = (col: string, val: unknown) => {
    sets.push(`${col} = ?`)
    params.push(val)
  }
  if (has('name') && body.name) set('name', body.name)
  if (has('status') && body.status) set('status', body.status)
  if (has('session_id')) set('session_id', body.session_id ?? null)
  if (has('round') && body.round != null) set('round', body.round)
  if (has('current_turn_index') && body.current_turn_index != null) set('current_turn_index', body.current_turn_index)
  if (has('finished_at')) set('finished_at', body.finished_at ?? null)
  if (has('notepad')) set('notepad', body.notepad || null)
  if (has('combat_log')) set('combat_log', Array.isArray(body.combat_log) && body.combat_log.length ? JSON.stringify(body.combat_log.slice(-500)) : null)
  if (has('guided')) set('guided', body.guided ? 1 : 0)
  sets.push('updated_at = CURRENT_TIMESTAMP')

  const before = db.prepare('SELECT status FROM encounters WHERE id = ? AND deleted_at IS NULL').get(id) as { status: string } | undefined
  db.prepare(`UPDATE encounters SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`).run(...params, id)
  // Starting a fight: the PCs come in with the HP and conditions they have right now
  if (before && ['setup', 'initiative'].includes(before.status) && body.status === 'active') bringPartyStatusToEncounter(db, Number(id))
  // Ending a fight: the PCs keep the HP and conditions they ended it with (Party card, party strip)
  if (before?.status === 'active' && body.status === 'finished') keepPartyStatusFromEncounter(db, Number(id))

  const encounter = db
    .prepare(
      `
    SELECT * FROM encounters WHERE id = ? AND deleted_at IS NULL
  `,
    )
    .get(id)

  if (!encounter) {
    throw createError({
      statusCode: 404,
      message: 'Encounter not found',
    })
  }

  // Send the log back as a list, like the GET does (the store merges this reply)
  const e = encounter as Record<string, unknown>
  let combatLog: unknown[] = []
  try {
    combatLog = e.combat_log ? JSON.parse(String(e.combat_log)) : []
  }
  catch {
    combatLog = []
  }
  return { ...e, combat_log: Array.isArray(combatLog) ? combatLog.filter(x => x && typeof x === 'object') : [] }
})
