import { getDb } from '../../../../utils/db'
import { getPartyStatus } from '../../../../utils/partyStatus'
import { loadParticipants } from '../../../../utils/encounterParticipants'
import { abilityMod } from '../../../../../types/statblock'
import { CONDITIONS } from '../../../../../types/combat-conditions'
import { getMonster } from '../../../../utils/monsters'

interface EntityRow {
  id: number
  name: string
  type_name: string
  image_url: string | null
}

interface ParticipantInput {
  entityId?: number
  /** A creature from the monster library (no entry of its own) */
  monsterId?: number
  /** Roll its HP from the formula instead of the average */
  rollHp?: boolean
  currentHp?: number
  maxHp?: number
  /** Start on the reserve bench (not in the turn order yet) */
  inReserve?: boolean
  initiative?: number | null
  /** A special turn with no creature: the World Turn or Lair actions */
  special?: 'world' | 'lair'
  name?: string
}

export default defineEventHandler(async (event) => {
  const db = getDb()
  const encounterId = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!encounterId) {
    throw createError({ statusCode: 400, message: 'Encounter ID is required' })
  }

  // Support both formats: { entityIds: number[] } or { participants: ParticipantInput[] }
  let inputs: ParticipantInput[]

  if (body.participants && Array.isArray(body.participants)) {
    inputs = body.participants
  }
  else if (body.entityIds && Array.isArray(body.entityIds)) {
    inputs = body.entityIds.map((id: number) => ({ entityId: id }))
  }
  else if (body.monsters && Array.isArray(body.monsters)) {
    // [{ monsterId, count, rollHp }]
    inputs = (body.monsters as Array<{ monsterId: number, count?: number, rollHp?: boolean, inReserve?: boolean }>).flatMap(m =>
      Array.from({ length: Math.min(30, Math.max(1, Number(m.count) || 1)) }, () => ({ monsterId: Number(m.monsterId), rollHp: !!m.rollHp, inReserve: !!m.inReserve })))
  }
  else {
    throw createError({ statusCode: 400, message: 'participants or entityIds array is required' })
  }

  // Verify encounter exists
  const encounter = db.prepare(
    'SELECT id, campaign_id FROM encounters WHERE id = ? AND deleted_at IS NULL',
  ).get(encounterId) as { id: number, campaign_id: number } | undefined

  if (!encounter) {
    throw createError({ statusCode: 404, message: 'Encounter not found' })
  }

  // Get current max sort_order
  const maxOrder = db.prepare(
    'SELECT COALESCE(MAX(sort_order), -1) as max_order FROM encounter_participants WHERE encounter_id = ?',
  ).get(encounterId) as { max_order: number }
  let sortOrder = maxOrder.max_order + 1

  const insertStmt = db.prepare(`
    INSERT INTO encounter_participants (encounter_id, entity_id, display_name, duplicate_index, current_hp, max_hp, sort_order, in_reserve, initiative)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertSpecial = db.prepare(`
    INSERT INTO encounter_participants (encounter_id, kind, display_name, duplicate_index, current_hp, max_hp, sort_order, initiative)
    VALUES (?, ?, ?, 0, 0, 0, ?, ?)
  `)

  const insertMonster = db.prepare(`
    INSERT INTO encounter_participants (encounter_id, monster_id, display_name, duplicate_index, current_hp, max_hp, sort_order, initiative, in_reserve)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const d = (sides: number) => 1 + Math.floor(Math.random() * sides)
  const rollFormula = (f: string): number | null => {
    const m = f.replace(/\s/g, '').match(/^(\d+)d(\d+)([+-]\d+)?$/)
    if (!m) return null
    let total = Number(m[3] || 0)
    for (let i = 0; i < Number(m[1]); i++) total += d(Number(m[2]))
    return Math.max(1, total)
  }

  // PCs walk in with the HP and conditions they have right now (party bar), not what's on the sheet
  const party = new Map(getPartyStatus(db, encounter.campaign_id).map(p => [p.id, p]))

  const insertMany = db.transaction(() => {
    for (const input of inputs) {
      if (input.special === 'world' || input.special === 'lair') {
        const exists = db.prepare('SELECT id FROM encounter_participants WHERE encounter_id = ? AND kind = ?').get(encounterId, input.special)
        if (exists) continue
        const name = input.name?.trim() || (input.special === 'world' ? 'World Turn' : 'Lair Actions')
        insertSpecial.run(encounterId, input.special, name, input.special === 'world' ? 100000 : sortOrder++, input.special === 'lair' ? 20 : null)
        continue
      }
      if (input.monsterId) {
        const monster = getMonster(db, input.monsterId)
        if (!monster) continue
        const b = monster.block
        const hp = (input.rollHp && b.hp_formula ? rollFormula(b.hp_formula) : null) ?? b.hp ?? 0
        const dup = db.prepare('SELECT COUNT(*) as cnt FROM encounter_participants WHERE encounter_id = ? AND monster_id = ?').get(encounterId, monster.id) as { cnt: number }
        // Monsters roll their own initiative (d20 + Dex)
        insertMonster.run(encounterId, monster.id, monster.name, dup.cnt, hp, hp, sortOrder++, d(20) + abilityMod(b.dex), input.inReserve ? 1 : 0)
        continue
      }
      if (!input.entityId) continue
      const entity = db.prepare(`
        SELECT e.id, e.name, et.name as type_name, e.image_url
        FROM entities e
        JOIN entity_types et ON et.id = e.type_id
        WHERE e.id = ? AND e.deleted_at IS NULL
      `).get(input.entityId) as EntityRow | undefined

      if (!entity) continue

      const dupCount = db.prepare(
        'SELECT COUNT(*) as cnt FROM encounter_participants WHERE encounter_id = ? AND entity_id = ?',
      ).get(encounterId, input.entityId) as { cnt: number }

      const pc = entity.type_name === 'Player' ? party.get(entity.id) : undefined
      const added = insertStmt.run(
        encounterId,
        input.entityId,
        entity.name,
        dupCount.cnt,
        pc?.max_hp ? pc.current_hp ?? pc.max_hp : input.currentHp ?? 0,
        pc?.max_hp ? pc.max_hp : input.maxHp ?? 0,
        sortOrder++,
        input.inReserve ? 1 : 0,
        input.initiative ?? null,
      )
      if (pc?.max_hp && dupCount.cnt === 0) {
        if (pc.temp_hp) db.prepare('UPDATE encounter_participants SET temp_hp = ? WHERE id = ?').run(pc.temp_hp, added.lastInsertRowid)
        for (const key of pc.conditions) {
          const c = CONDITIONS.find(x => x.key === key)
          if (c) db.prepare('INSERT INTO encounter_effects (participant_id, name, icon, duration_type) VALUES (?, ?, ?, \'infinite\')').run(added.lastInsertRowid, c.name, c.icon)
        }
      }
    }
  })

  insertMany()

  // Return updated encounter with participants
  const updatedEncounter = db.prepare(`
    SELECT id, campaign_id, session_id, name, status, round, current_turn_index,
      created_at, updated_at, finished_at, notepad, guided, combat_log
    FROM encounters
    WHERE id = ? AND deleted_at IS NULL
  `).get(encounterId) as Record<string, unknown>

  const participants = loadParticipants(db, encounterId)

  let combatLog: unknown[] = []
  try {
    combatLog = updatedEncounter.combat_log ? JSON.parse(String(updatedEncounter.combat_log)) : []
  }
  catch {
    combatLog = []
  }
  return { ...updatedEncounter, combat_log: combatLog, participants }
})
