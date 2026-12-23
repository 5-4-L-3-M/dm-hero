import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { bringPartyStatusToEncounter, changePartyStatus, getPartyStatus, keepPartyStatusFromEncounter } from '../../server/utils/partyStatus'
import { changeNow, shiftDate } from '../../server/utils/now'
import { classResources, cleanResources } from '../../types/class-resources'
import { hpAfter, parseHpCommand, parseHpInput } from '../../types/party-status'

// One HP number per champion, their slots and uses, and the time / weather dial
let db: Database.Database
let campaign: number
let lyra: number
let henry: number

vi.mock('../../server/utils/db', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/utils/db')>()
  return { ...original, getDb: () => db }
})

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Aevum').lastInsertRowid)
  const type = (db.prepare('SELECT id FROM entity_types WHERE name = ?').get('Player') as { id: number }).id
  const add = (name: string, metadata: unknown) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES (?, ?, ?, ?)').run(type, campaign, name, JSON.stringify(metadata)).lastInsertRowid)
  lyra = add('Lyra Mossheart', { hp: 40, classes: [{ name: 'Druid', level: 5 }] })
  henry = add('Henry Kidd', { hp: 30, classes: [{ name: 'Pirate', level: 3 }, { name: 'Warlock', level: 2 }] })
})

function fight(name: string, status = 'active') {
  const enc = Number(db.prepare('INSERT INTO encounters (campaign_id, name, status) VALUES (?, ?, ?)').run(campaign, name, status).lastInsertRowid)
  const p = Number(db.prepare('INSERT INTO encounter_participants (encounter_id, entity_id, display_name, current_hp, max_hp) VALUES (?, ?, ?, 7, 25)').run(enc, lyra, 'Lyra').lastInsertRowid)
  return { enc, p }
}
const pc = (id: number) => getPartyStatus(db, campaign).find(x => x.id === id)!

describe('one HP number', () => {
  it('goes to the running fight, shows it everywhere, and is kept afterwards', () => {
    const { enc, p } = fight('Dock brawl')
    expect(pc(lyra)).toMatchObject({ current_hp: 7, max_hp: 25, fight: { encounter_id: enc, participant_id: p } })

    changePartyStatus(db, lyra, { current_hp: 0, conditions: ['poisoned'] })
    expect(db.prepare('SELECT current_hp, combat_status, is_ko FROM encounter_participants WHERE id = ?').get(p)).toEqual({ current_hp: 0, combat_status: 'downed', is_ko: 1 })
    expect(pc(lyra).conditions).toEqual(['poisoned'])

    changePartyStatus(db, lyra, { current_hp: 5, conditions: [] })
    expect(pc(lyra)).toMatchObject({ current_hp: 5, conditions: [], fight: { combat_status: 'active' } })

    keepPartyStatusFromEncounter(db, enc)
    db.prepare('UPDATE encounters SET status = \'finished\' WHERE id = ?').run(enc)
    expect(pc(lyra)).toMatchObject({ current_hp: 5, max_hp: 40, fight: null })
  })

  it('a test run never touches the real HP', () => {
    const { enc } = fight('Dock brawl (test run)')
    expect(pc(lyra)).toMatchObject({ current_hp: 40, fight: null })
    changePartyStatus(db, lyra, { current_hp: 33 })
    keepPartyStatusFromEncounter(db, enc)
    bringPartyStatusToEncounter(db, enc)
    expect(pc(lyra).current_hp).toBe(33)
    expect(db.prepare('SELECT current_hp FROM encounter_participants WHERE encounter_id = ?').get(enc)).toEqual({ current_hp: 7 })
  })

  it('a fight set up long ago starts with their HP and conditions of today', () => {
    changePartyStatus(db, lyra, { current_hp: 31, temp_hp: 4, conditions: ['prone'] })
    const { enc, p } = fight('Set up weeks ago', 'setup')
    bringPartyStatusToEncounter(db, enc)
    expect(db.prepare('SELECT current_hp, max_hp, temp_hp FROM encounter_participants WHERE id = ?').get(p)).toEqual({ current_hp: 31, max_hp: 40, temp_hp: 4 })
    expect(db.prepare('SELECT name FROM encounter_effects WHERE participant_id = ?').all(p)).toEqual([{ name: 'Prone' }])
  })
})

describe('spell slots and uses', () => {
  it('start from the class, keep what was changed, and can go back', () => {
    expect(pc(lyra).resources).toEqual({ slots: { 1: { max: 4, used: 0 }, 2: { max: 3, used: 0 }, 3: { max: 2, used: 0 } }, uses: { 'Wild Shape': { max: 2, used: 0 } } })
    expect(pc(henry).resources).toEqual({ slots: {}, uses: { 'Pact slots (level 1)': { max: 2, used: 0 } } })

    changePartyStatus(db, henry, { resources: { slots: {}, uses: { Grog: { max: 3, used: 1 } } } })
    changePartyStatus(db, henry, { current_hp: 12 })
    expect(pc(henry)).toMatchObject({ current_hp: 12, resources: { uses: { Grog: { max: 3, used: 1 } } } })
    changePartyStatus(db, henry, { resources: null })
    expect(Object.keys(pc(henry).resources.uses)).toEqual(['Pact slots (level 1)'])
  })

  it('spent in a fight stays spent after it', () => {
    const { enc } = fight('Dock brawl')
    const resources = pc(lyra).resources
    resources.slots['1']!.used = 3
    changePartyStatus(db, lyra, { resources })
    keepPartyStatusFromEncounter(db, enc)
    db.prepare('UPDATE encounters SET status = \'finished\' WHERE id = ?').run(enc)
    expect(pc(lyra).resources.slots['1']).toEqual({ max: 4, used: 3 })
  })

  it('mixes casters by the book, leaves homebrew empty and drops junk', () => {
    expect(Object.keys(classResources([{ name: 'Wizard', level: 3 }, { name: 'Paladin', level: 4 }]).slots)).toEqual(['1', '2', '3'])
    expect(classResources([{ name: 'Witcher', level: 5 }])).toEqual({ slots: {}, uses: {} })
    expect(cleanResources({ slots: { 1: { max: 2, used: 9 }, 12: { max: 1 } }, uses: { Ki: { max: 'x' } } })).toEqual({ slots: { 1: { max: 2, used: 2 } }, uses: {} })
  })
})

describe('typing HP', () => {
  const s = { max_hp: 36, current_hp: 20, temp_hp: 5 }
  it('reads -6, +4, 36 and full; temp HP goes first', () => {
    expect(hpAfter(s, parseHpInput('-6')!)).toEqual({ current_hp: 19, temp_hp: 0 })
    expect(hpAfter(s, parseHpInput('+ 40')!)).toEqual({ current_hp: 36, temp_hp: 5 })
    expect(hpAfter(s, parseHpInput('12')!)).toEqual({ current_hp: 12, temp_hp: 5 })
    expect(hpAfter(s, parseHpInput('FULL')!)).toEqual({ current_hp: 36, temp_hp: 5 })
    expect(parseHpInput('six')).toBeNull()
  })
  it('finds who is meant, and does nothing when two people fit', () => {
    const party = [{ name: 'Henry Kidd' }, { name: 'Lyra Mossheart' }, { name: 'Moros' }]
    expect(parseHpCommand('henry -6', party)).toEqual({ pc: party[0], input: { kind: 'change', by: -6 } })
    expect(parseHpCommand('kidd full', party)?.pc).toBe(party[0])
    expect(parseHpCommand('mo 12', party)).toBeNull()
    expect(parseHpCommand('low-fields', party)).toBeNull()
  })
})

describe('time, day and weather', () => {
  const months = [{ days: 10 }, { days: 12 }]
  const cfg = { current_year: 2, current_month: 2, current_day: 12, leap_year_interval: 0, leap_year_month: 1, leap_year_extra_days: 0 }
  it('moves over month and year ends, both ways, with leap days', () => {
    expect(shiftDate(cfg, months, 1)).toEqual({ year: 3, month: 1, day: 1 })
    expect(shiftDate({ ...cfg, current_month: 1, current_day: 1 }, months, -1)).toEqual({ year: 1, month: 2, day: 12 })
    expect(shiftDate({ ...cfg, leap_year_interval: 2, leap_year_month: 2, leap_year_extra_days: 1 }, months, 1)).toEqual({ year: 2, month: 2, day: 13 })
    expect(shiftDate({ ...cfg, current_year: 1, current_month: 1, current_day: 1 }, months, -1)).toEqual({ year: 1, month: 1, day: 1 })
  })
  it('sets the time and today\'s weather; each day keeps its own', () => {
    db.prepare('INSERT INTO calendar_config (campaign_id, current_year, current_month, current_day) VALUES (?, 2, 1, 3)').run(campaign)
    for (const [i, n] of ['Frost', 'Thaw'].entries()) db.prepare('INSERT INTO calendar_months (campaign_id, name, days, sort_order) VALUES (?, ?, 10, ?)').run(campaign, n, i)
    expect(changeNow(db, campaign, { time: 'dusk', weather: { type: 'fog', temperature: 4 } })).toMatchObject({ time: 'dusk', weather: { type: 'fog', temperature: 4 } })
    expect(changeNow(db, campaign, { weather: { type: 'rain' } }).weather).toMatchObject({ type: 'rain', temperature: 4 })
    expect(changeNow(db, campaign, { days: 1 })).toMatchObject({ date: { day: 4 }, time: 'dusk', weather: null })
    expect(changeNow(db, campaign, { days: -1 }).weather).toMatchObject({ type: 'rain', temperature: 4 })
    expect(changeNow(db, campaign, { time: null, weather: { type: 'lava' } })).toMatchObject({ time: null, weather: { type: 'rain' } })
  })
})

describe('changes from outside', () => {
  beforeAll(() => {
    (globalThis as Record<string, unknown>).defineEventHandler = (handler: unknown) => handler
  })
  it('count when Claude saves something, not when the app window does', async () => {
    const { getImportSignal } = await import('../../server/utils/importSignal')
    const handler = (await import('../../server/middleware/live-changes')).default as unknown as (e: unknown) => void
    const request = (method: string, headers: Record<string, string>, statusCode = 200, path = '/api/npcs') => {
      const before = getImportSignal().changes
      handler({ method, path, node: { req: { headers }, res: { statusCode, once: (_: string, done: () => void) => done() } } })
      return getImportSignal().changes - before
    }
    expect(request('PATCH', {})).toBe(1)
    expect(request('PATCH', { 'sec-fetch-site': 'same-origin' })).toBe(0)
    expect(request('GET', {})).toBe(0)
    expect(request('POST', {}, 400)).toBe(0)
  })
})
