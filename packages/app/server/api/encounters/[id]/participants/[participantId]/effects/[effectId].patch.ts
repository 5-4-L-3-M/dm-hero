import { getDb } from '../../../../../../utils/db'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const effectId = getRouterParam(event, 'effectId')
  const body = (await readBody(event)) ?? {}

  if (!effectId) {
    throw createError({ statusCode: 400, message: 'Effect ID is required' })
  }

  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k)
  const sets: string[] = []
  const params: unknown[] = []
  if (has('remaining_rounds')) {
    sets.push('remaining_rounds = ?')
    params.push(body.remaining_rounds ?? null)
  }
  if (has('duration_type') && ['infinite', 'rounds', 'concentration'].includes(body.duration_type)) {
    sets.push('duration_type = ?')
    params.push(body.duration_type)
  }
  if (has('duration_rounds')) {
    sets.push('duration_rounds = ?')
    params.push(body.duration_rounds ?? null)
  }
  if (has('paused')) {
    sets.push('paused = ?')
    params.push(body.paused ? 1 : 0)
  }
  if (has('note')) {
    sets.push('note = ?')
    params.push(body.note || null)
  }
  if (has('source_participant_id')) {
    sets.push('source_participant_id = ?')
    params.push(body.source_participant_id ?? null)
  }

  if (sets.length) db.prepare(`UPDATE encounter_effects SET ${sets.join(', ')} WHERE id = ?`).run(...params, effectId)

  return db.prepare('SELECT * FROM encounter_effects WHERE id = ?').get(effectId)
})
