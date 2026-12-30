import type Database from 'better-sqlite3'
import type { PlayerForm } from '../../types/player-form'
import { readCharacterInfo } from '../../types/player'
import { activeForm, getForm } from './playerForms'
import { getPartyStatus, setPartyStatus } from './partyStatus'

type Body = Record<string, unknown>
const fail = (statusCode: number, message: string) => createError({ statusCode, message })

function requirePlayer(db: Database.Database, id: unknown): { id: number, campaign_id: number, metadata: string | null } {
  const pc = db.prepare(`
    SELECT e.id, e.campaign_id, e.metadata FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = 'Player'
    WHERE e.id = ? AND e.deleted_at IS NULL`).get(Number(id) || 0) as { id: number, campaign_id: number, metadata: string | null } | undefined
  if (!pc) throw fail(404, 'Player not found')
  return pc
}
function requireForm(db: Database.Database, id: unknown): PlayerForm {
  const form = getForm(db, Number(id) || 0)
  if (!form) throw fail(404, 'Form not found')
  return form
}
const now = (db: Database.Database, pc: { id: number, campaign_id: number }) => getPartyStatus(db, pc.campaign_id).find(p => p.id === pc.id)

/** Their HP, wherever it counts right now: in the running fight as well as between fights */
function putHp(db: Database.Database, pc: { id: number, campaign_id: number }, hp: number, max: number, temp: number) {
  const fight = now(db, pc)?.fight
  setPartyStatus(db, pc.id, { current_hp: hp, temp_hp: temp })
  if (!fight) return
  const up = hp > 0 && fight.combat_status !== 'dead'
  db.prepare('UPDATE encounter_participants SET current_hp = ?, max_hp = ?, temp_hp = ? WHERE id = ?').run(hp, max, temp, fight.participant_id)
  if (up) db.prepare('UPDATE encounter_participants SET combat_status = \'active\', is_ko = 0, death_saves = NULL WHERE id = ?').run(fight.participant_id)
  else if (fight.combat_status === 'active') db.prepare('UPDATE encounter_participants SET combat_status = \'downed\', is_ko = 1 WHERE id = ?').run(fight.participant_id)
}

/** Into a form, or back to themselves (null). `over` = damage the form's bar had no room for */
export function turnInto(db: Database.Database, playerId: unknown, formId: number | null, over = 0): PlayerForm | null {
  const pc = requirePlayer(db, playerId)
  const next = formId === null ? null : requireForm(db, formId)
  if (next && next.player_id !== pc.id) throw fail(404, 'Form not found')
  const old = activeForm(db, pc.id)
  if ((old?.id ?? null) === (next?.id ?? null)) return old
  db.transaction(() => {
    if (old) {
      const was = now(db, pc)
      db.prepare('UPDATE player_forms SET is_on = 0, kept_hp = NULL WHERE id = ?').run(old.id)
      if (old.own_bar) {
        const max = Number((db.prepare('SELECT json_extract(metadata, \'$.hp\') AS hp FROM entities WHERE id = ?').get(pc.id) as { hp: unknown }).hp) || 0
        const kept = old.kept_hp ?? max
        const hp = was?.current_hp === 0 && !old.falls_back ? 0 : Math.max(0, kept - over)
        putHp(db, pc, max ? Math.min(max, hp) : hp, max, 0)
      }
    }
    if (next) {
      const was = now(db, pc)
      db.prepare('UPDATE player_forms SET is_on = 1, kept_hp = ? WHERE id = ?').run(next.own_bar ? was?.current_hp ?? null : null, next.id)
      if (next.own_bar) putHp(db, pc, next.hp_max!, next.hp_max!, Math.max(next.temp_hp, was?.temp_hp ?? 0))
      else if (next.temp_hp > (was?.temp_hp ?? 0) && was?.max_hp) putHp(db, pc, was.current_hp ?? was.max_hp, was.max_hp, next.temp_hp)
    }
  })()
  return next
}

/** After damage: a form whose bar ran out gives them their own shape and HP back */
export function settleForm(db: Database.Database, playerId: number, over = 0): boolean {
  const form = activeForm(db, playerId)
  if (!form?.own_bar || !form.falls_back) return false
  const pc = requirePlayer(db, playerId)
  if (now(db, pc)?.current_hp !== 0) return false
  turnInto(db, playerId, null, Math.max(0, Number(over) || 0))
  return true
}

/** Undo of a hit that ended a form: back in it, with their own HP as it was */
export function backInForm(db: Database.Database, playerId: number, form: { id: number, kept_hp: number | null }) {
  if (activeForm(db, playerId)?.id === form.id || getForm(db, form.id)?.player_id !== playerId) return
  turnInto(db, playerId, form.id)
  db.prepare('UPDATE player_forms SET kept_hp = ? WHERE id = ?').run(form.kept_hp, form.id)
}

const whole = (v: unknown, max: number) => (v === null || v === '' || v === undefined || !Number.isFinite(Number(v)) ? null : Math.min(max, Math.max(0, Math.round(Number(v)))))
const file = (v: unknown) => (typeof v === 'string' && /^[\w-][\w .()-]*\.\w{2,5}$/.test(v) ? v : null)

export function addForm(db: Database.Database, body: Body): PlayerForm {
  const pc = requirePlayer(db, body.player_id)
  const monster = db.prepare('SELECT id FROM monsters WHERE id = ? AND campaign_id = ?').get(Number(body.monster_id) || 0, pc.campaign_id) as { id: number } | undefined
  if (!monster) throw fail(404, 'Creature not found')
  const id = Number(db.prepare('INSERT INTO player_forms (player_id, monster_id) VALUES (?, ?)').run(pc.id, monster.id).lastInsertRowid)
  // Their own HP goes on in every form; Wild Shape brings temporary HP, one per druid level (2024 rules)
  const druid = readCharacterInfo(JSON.parse(pc.metadata || '{}')).classes.find(c => c.name.trim().toLowerCase() === 'druid')
  return changeForm(db, id, { own_bar: false, temp_hp: druid?.level ?? 0, ...body })
}

/** name, image, ac and hp_max null = what the creature says */
export function changeForm(db: Database.Database, id: unknown, body: Body): PlayerForm {
  const before = requireForm(db, id)
  const set = (column: string, v: unknown) => db.prepare(`UPDATE player_forms SET ${column} = ? WHERE id = ?`).run(v, before.id)
  db.transaction(() => {
    // Another kind of health while it's on: out of it and in again
    const health = before.on && (('own_bar' in body && !!body.own_bar !== before.own_bar) || ('hp_max' in body && before.own_bar && whole(body.hp_max, 9999) !== before.hp_max))
    if (health) turnInto(db, before.player_id, null)
    if ('name' in body) set('name', typeof body.name === 'string' ? body.name.trim().slice(0, 80) || null : null)
    if ('image' in body) set('image', file(body.image))
    if ('ac' in body) set('ac', whole(body.ac, 40))
    if ('hp_max' in body) set('hp_max', whole(body.hp_max, 9999) || null)
    if ('own_bar' in body) set('own_bar', body.own_bar ? 1 : 0)
    if ('falls_back' in body) set('falls_back', body.falls_back ? 1 : 0)
    if ('temp_hp' in body) set('temp_hp', whole(body.temp_hp, 999) ?? 0)
    if (health) turnInto(db, before.player_id, before.id)
  })()
  return requireForm(db, before.id)
}

export function removeForm(db: Database.Database, id: unknown) {
  const form = requireForm(db, id)
  if (form.on) turnInto(db, form.player_id, null)
  db.prepare('DELETE FROM player_forms WHERE id = ?').run(form.id)
  return { ok: true }
}
