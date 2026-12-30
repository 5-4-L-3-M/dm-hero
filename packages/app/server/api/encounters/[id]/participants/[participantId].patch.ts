import { getDb } from '../../../../utils/db'
import { loadParticipants } from '../../../../utils/encounterParticipants'
import { backInForm, settleForm } from '../../../../utils/formSwitch'
import { getPartyStatus } from '../../../../utils/partyStatus'
import { COMBAT_STATUSES } from '../../../../../types/encounter'

export default defineEventHandler(async (event) => {
  const db = getDb()
  const encounterId = getRouterParam(event, 'id')
  const participantId = getRouterParam(event, 'participantId')
  const body = (await readBody(event)) ?? {}

  if (!encounterId || !participantId) {
    throw createError({ statusCode: 400, message: 'Encounter ID and Participant ID are required' })
  }

  // The champion this is, when it's them in the running fight: only then a form's HP is at stake
  const pc = () => {
    const row = db.prepare('SELECT ep.entity_id, e.campaign_id FROM encounter_participants ep JOIN encounters e ON e.id = ep.encounter_id WHERE ep.id = ?').get(participantId) as { entity_id: number | null, campaign_id: number } | undefined
    return row?.entity_id ? getPartyStatus(db, row.campaign_id).find(p => p.id === row.entity_id && p.fight?.participant_id === Number(participantId)) : undefined
  }
  // Undo of the hit that ended a form
  if (body.form?.id) {
    const who = pc()
    if (who) backInForm(db, who.id, body.form)
  }

  // Only the fields sent are changed; null clears the ones that can be empty
  const sets: string[] = []
  const params: unknown[] = []
  const set = (col: string, val: unknown) => {
    sets.push(`${col} = ?`)
    params.push(val)
  }
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k)

  if (has('initiative')) set('initiative', body.initiative)
  for (const k of ['current_hp', 'max_hp', 'temp_hp', 'sort_order']) {
    if (has(k) && body[k] != null) set(k, Number(body[k]) || 0)
  }
  if (has('notes')) set('notes', body.notes || null)
  if (has('display_name') && body.display_name?.trim()) set('display_name', body.display_name.trim())
  if (has('in_reserve')) set('in_reserve', body.in_reserve ? 1 : 0)
  if (has('concentration')) set('concentration', body.concentration || null)
  if (has('death_saves')) set('death_saves', body.death_saves ? JSON.stringify(body.death_saves) : null)
  if (has('boss')) set('boss', body.boss ? JSON.stringify(body.boss) : null)
  if (has('side')) set('side', ['ally', 'enemy', 'neutral'].includes(body.side) ? body.side : null)
  if (has('turn_state')) set('turn_state', body.turn_state ? JSON.stringify(body.turn_state) : null)
  if (has('resources')) set('resources', body.resources ? JSON.stringify(body.resources) : null)
  if (has('combat_status') && (COMBAT_STATUSES as readonly string[]).includes(body.combat_status)) {
    set('combat_status', body.combat_status)
    // Keep the old KO flag in step for older screens
    if (!has('is_ko')) set('is_ko', ['downed', 'stable', 'dead'].includes(body.combat_status) ? 1 : 0)
  }
  if (has('is_ko') && body.is_ko != null) {
    set('is_ko', body.is_ko ? 1 : 0)
    if (!has('combat_status')) set('combat_status', body.is_ko ? 'downed' : 'active')
  }

  if (sets.length) {
    db.prepare(`UPDATE encounter_participants SET ${sets.join(', ')} WHERE id = ? AND encounter_id = ?`)
      .run(...params, participantId, encounterId)
  }

  if (has('current_hp') && Number(body.current_hp) <= 0) {
    const who = pc()
    if (who) settleForm(db, who.id, body.over)
  }

  const participant = loadParticipants(db, encounterId, participantId)[0]

  if (!participant) {
    throw createError({ statusCode: 404, message: 'Participant not found' })
  }

  return participant
})
