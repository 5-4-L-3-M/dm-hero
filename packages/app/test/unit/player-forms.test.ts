import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { addForm, backInForm, changeForm, removeForm, settleForm, turnInto } from '../../server/utils/formSwitch'
import { formBlock, getForm } from '../../server/utils/playerForms'
import { changePartyStatus, getPartyStatus, keepPartyStatusFromEncounter } from '../../server/utils/partyStatus'
import { loadParticipants } from '../../server/utils/encounterParticipants'

let db: Database.Database
let campaign: number
let druid: number
let ranger: number
let wolf: number
let bear: number
const pc = (id: number) => getPartyStatus(db, campaign).find(p => p.id === id)!
const hp = (id: number) => [pc(id).current_hp, pc(id).max_hp]
const fight = (...who: number[]) => {
  const enc = Number(db.prepare('INSERT INTO encounters (campaign_id, name, status, round, current_turn_index) VALUES (?, \'Ambush\', \'active\', 1, 0)').run(campaign).lastInsertRowid)
  who.forEach((id, i) => db.prepare('INSERT INTO encounter_participants (encounter_id, entity_id, display_name, current_hp, max_hp, sort_order) VALUES (?, ?, \'x\', ?, ?, ?)').run(enc, id, pc(id).current_hp, pc(id).max_hp, i))
  return enc
}

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (\'Forms\')').run().lastInsertRowid)
  const add = (name: string, cls: string, max: number) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES ((SELECT id FROM entity_types WHERE name = \'Player\'), ?, ?, ?)')
    .run(campaign, name, JSON.stringify({ hp: max, ac: 14, classes: [{ name: cls, level: 5 }] })).lastInsertRowid)
  const beast = (name: string, block: object) => Number(db.prepare('INSERT INTO monsters (campaign_id, name, block) VALUES (?, ?, ?)').run(campaign, name, JSON.stringify(block)).lastInsertRowid)
  druid = add('Fern', 'Druid', 40)
  ranger = add('Bramble', 'Ranger', 30)
  wolf = beast('Wolf', { ac: 13, ac_note: 'natural', hp: 11, hp_formula: '2d8+2', str: 12, int: 3 })
  bear = beast('Werebear', { ac: 11, hp: 135, str: 19, int: 11 })
  const template = Number(db.prepare('INSERT INTO stat_templates (name) VALUES (\'t\')').run().lastInsertRowid)
  db.prepare('INSERT INTO entity_stats (entity_id, template_id, values_json) VALUES (?, ?, ?)').run(druid, template, JSON.stringify({ int: 15, str: 8 }))
})

describe('a form with its own bar', () => {
  it('counts instead of their HP, and turns them back with what was left when it runs out', () => {
    changePartyStatus(db, druid, { current_hp: 25 })
    const form = addForm(db, { player_id: druid, monster_id: wolf, own_bar: true, temp_hp: 0 })
    expect(form).toMatchObject({ name: 'Wolf', ac: 13, own_bar: true, falls_back: true, on: false })
    turnInto(db, druid, form.id)
    expect(hp(druid)).toEqual([11, 11])
    expect(pc(druid).ac).toBe(14) // their own stays underneath
    changePartyStatus(db, druid, { current_hp: 4 })
    expect(settleForm(db, druid)).toBe(false)
    changePartyStatus(db, druid, { current_hp: 0 })
    expect(settleForm(db, druid, 6)).toBe(true)
    expect(hp(druid)).toEqual([19, 40])
    expect(pc(druid).forms[0]!.on).toBe(false)
  })

  it('works in a fight, keeps them standing, and can be undone', () => {
    const form = addForm(db, { player_id: druid, monster_id: wolf, own_bar: true, temp_hp: 0 })
    const enc = fight(druid)
    turnInto(db, druid, form.id)
    const me = () => loadParticipants(db, enc)[0] as unknown as { id: number, current_hp: number, max_hp: number, combat_status: string, form: { id: number, kept_hp: number } | null, statblock: { ac: number } | null }
    expect(me()).toMatchObject({ current_hp: 11, max_hp: 11, form: { name: 'Wolf', falls_back: true, kept_hp: 40 }, statblock: { ac: 13, int: 15, str: 12 } })
    const before = me().form!
    changePartyStatus(db, druid, { current_hp: 0 })
    settleForm(db, druid, 5)
    expect(me()).toMatchObject({ current_hp: 35, max_hp: 40, combat_status: 'active', form: null })
    backInForm(db, druid, before)
    expect(hp(druid)).toEqual([11, 11])
    turnInto(db, druid, null)
    expect(hp(druid)).toEqual([40, 40])
    keepPartyStatusFromEncounter(db, enc)
    db.prepare('UPDATE encounters SET status = \'finished\'').run()
    expect(hp(druid)).toEqual([40, 40])
  })

  it('really down when the form says so', () => {
    const form = addForm(db, { player_id: ranger, monster_id: bear, own_bar: true, falls_back: false })
    turnInto(db, ranger, form.id)
    expect(hp(ranger)).toEqual([135, 135])
    changePartyStatus(db, ranger, { current_hp: 0 })
    expect(settleForm(db, ranger)).toBe(false)
    turnInto(db, ranger, null)
    expect(hp(ranger)).toEqual([0, 30])
  })
})

describe('a form on their own HP', () => {
  it('changes the stats, not the HP; at 0 they are down', () => {
    const form = addForm(db, { player_id: ranger, monster_id: bear })
    expect(form.own_bar).toBe(false)
    changePartyStatus(db, ranger, { current_hp: 12 })
    const enc = fight(ranger)
    turnInto(db, ranger, form.id)
    expect(hp(ranger)).toEqual([12, 30])
    expect(formBlock(db, getForm(db, form.id)!)).toMatchObject({ ac: 11, str: 19, hp: null })
    changePartyStatus(db, ranger, { current_hp: 0 })
    expect(settleForm(db, ranger)).toBe(false)
    expect(loadParticipants(db, enc)[0]).toMatchObject({ current_hp: 0, combat_status: 'downed' })
  })
  it('Wild Shape brings one temp HP per druid level', () => {
    const form = addForm(db, { player_id: druid, monster_id: wolf })
    expect(form).toMatchObject({ own_bar: false, temp_hp: 5 })
    turnInto(db, druid, form.id)
    expect(pc(druid)).toMatchObject({ current_hp: 40, max_hp: 40, temp_hp: 5 })
  })
  it('can bring temp HP', () => {
    const form = addForm(db, { player_id: ranger, monster_id: bear, temp_hp: 5 })
    turnInto(db, ranger, form.id)
    expect(pc(ranger)).toMatchObject({ current_hp: 30, temp_hp: 5 })
  })
})

describe('changing forms', () => {
  it('one at a time; straight from one into another keeps their own HP', () => {
    changePartyStatus(db, druid, { current_hp: 22 })
    const a = addForm(db, { player_id: druid, monster_id: wolf, own_bar: true, temp_hp: 0 })
    const b = addForm(db, { player_id: druid, monster_id: bear, name: 'Big one', own_bar: true, temp_hp: 0 })
    turnInto(db, druid, a.id)
    turnInto(db, druid, b.id)
    expect(pc(druid).forms.filter(f => f.on).map(f => f.name)).toEqual(['Big one'])
    expect(hp(druid)).toEqual([135, 135])
    changeForm(db, b.id, { hp_max: 50 })
    expect(hp(druid)).toEqual([50, 50])
    changeForm(db, b.id, { own_bar: false, ac: 16 })
    expect(hp(druid)).toEqual([22, 40])
    expect(pc(druid).forms.find(f => f.on)).toMatchObject({ ac: 16 })
    changeForm(db, b.id, { own_bar: true })
    removeForm(db, b.id)
    expect(hp(druid)).toEqual([22, 40])
    expect(() => turnInto(db, ranger, a.id)).toThrow()
  })
})
