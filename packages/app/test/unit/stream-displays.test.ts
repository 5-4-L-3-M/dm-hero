import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { dayStep, displayWorld, moonPhase } from '../../server/utils/displayWorld'
import { changePartyStatus, getPartyStatus, keepPartyStatusFromEncounter, setPartyStatus } from '../../server/utils/partyStatus'

// OBS overlays between and during fights: "Where & when", the party strip, the Party card's HP/conditions
let db: Database.Database

vi.mock('../../server/utils/db', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/utils/db')>()
  return { ...original, getDb: () => db }
})

interface FakeEvent { path: string, query: Record<string, unknown> }

beforeAll(() => {
  const g = globalThis as Record<string, unknown>
  g.defineEventHandler = (handler: unknown) => handler
  g.getQuery = (e: FakeEvent) => e.query
  g.setResponseHeader = () => {}
})

async function display<T>(path: string, query: Record<string, unknown> = {}): Promise<T> {
  const handler = (await import('../../server/middleware/display')).default as unknown as (e: FakeEvent) => T
  return handler({ path, query })
}

let campaign: number
let lyra: number
let henry: number

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Aevum').lastInsertRowid)
  const type = (name: string) => (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(name) as { id: number }).id
  const add = (t: string, name: string, extra: Record<string, unknown> = {}) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata, parent_entity_id) VALUES (?, ?, ?, ?, ?)')
    .run(type(t), campaign, name, extra.metadata ? JSON.stringify(extra.metadata) : null, extra.parent ?? null).lastInsertRowid)
  const vaelrun = add('Location', 'Vaelrun')
  const lowFields = add('Location', 'Low-Fields', { parent: vaelrun })
  lyra = add('Player', 'Lyra Mossheart', { metadata: { hp: 40 } })
  henry = add('Player', 'Henry Kidd', { metadata: { hp: 30 } })
  db.prepare('INSERT INTO story_board_settings (campaign_id, party_location_id) VALUES (?, ?)').run(campaign, lowFields)
})

describe('where & when', () => {
  it('shows the party location, date, weekday, weather and moons', () => {
    db.prepare('INSERT INTO calendar_config (campaign_id, current_year, current_month, current_day, era_name) VALUES (?, 2, 2, 3, ?)').run(campaign, 'AE')
    for (const [i, m] of ['Frost', 'Thaw'].entries()) db.prepare('INSERT INTO calendar_months (campaign_id, name, days, sort_order) VALUES (?, ?, 10, ?)').run(campaign, m, i)
    for (const [i, d] of ['Sun', 'Moon', 'Star'].entries()) db.prepare('INSERT INTO calendar_weekdays (campaign_id, name, sort_order) VALUES (?, ?, ?)').run(campaign, d, i)
    db.prepare('INSERT INTO calendar_moons (campaign_id, name, cycle_days, phase_offset) VALUES (?, ?, 8, 0)').run(campaign, 'Ao')
    db.prepare('INSERT INTO calendar_weather (campaign_id, zone_id, year, month, day, weather_type, temperature) VALUES (?, NULL, 2, 2, 3, ?, 10)').run(campaign, 'rain')

    const w = displayWorld(db, campaign)
    expect(w.place).toEqual({ id: expect.any(Number), name: 'Low-Fields', parent: 'Vaelrun' })
    // Day 33 since the start (20 in year 1, 10 in Frost, 3 in Thaw): weekday (33 - 1) % 3 = 2
    expect(w.date).toEqual({ day: 3, month: 'Thaw', year: 2, weekday: 'Star', era: 'AE' })
    expect(w.weather).toMatchObject({ type: 'rain', temperature: 10 })
    expect(w.moons).toEqual([{ name: 'Ao', phase: moonPhase(33 % 8, { cycle_days: 8, full_moon_duration: 1, new_moon_duration: 1 }) }])
  })

  it('splits a cycle like the calendar page', () => {
    const moon = { cycle_days: 8, full_moon_duration: 1, new_moon_duration: 1 }
    expect([0, 1, 4, 7].map(d => moonPhase(d, moon))).toEqual(['new', 'waxingCrescent', 'full', 'waningCrescent'])
  })

  it('knows where on the arc the time of day is, with the night on its own', () => {
    expect(dayStep('dawn')).toMatchObject({ night: false, at: 0 })
    const { at, stops } = dayStep('midday')
    expect(at).toBe((stops - 1) / 2)
    expect(dayStep('night')).toEqual({ night: true, at: 0, stops: 1 })
  })

  it('works with no calendar set up', () => {
    expect(displayWorld(db, campaign)).toMatchObject({ date: null, weather: null, moons: [], place: { name: 'Low-Fields' } })
  })
})

describe('fight log between fights', () => {
  it('sends "where & when" unless asked to hide', async () => {
    expect(await display('/display/log.json', { campaign })).toMatchObject({ active: false, world: { place: { name: 'Low-Fields' } } })
    expect(await display('/display/log.json', { campaign, idle: 'hide' })).toEqual({ active: false })
  })
})

describe('party status', () => {
  it('starts at full HP and keeps changes', () => {
    expect(getPartyStatus(db, campaign).map(p => [p.name, p.current_hp, p.max_hp])).toEqual([['Lyra Mossheart', 40, 40], ['Henry Kidd', 30, 30]])
    setPartyStatus(db, lyra, { current_hp: 12, conditions: ['poisoned', 'made-up'] })
    setPartyStatus(db, lyra, { temp_hp: 5 })
    expect(getPartyStatus(db, campaign)[0]).toMatchObject({ current_hp: 12, temp_hp: 5, conditions: ['poisoned'] })
  })

  it('leaves a hidden player off the strip, in a fight too, and nowhere else', async () => {
    const names = async () => (await display<{ party: Array<{ name: string }> }>('/display/party.json', { campaign })).party.map(p => p.name)
    changePartyStatus(db, henry, { off_stream: true })
    expect(await names()).toEqual(['Lyra Mossheart'])
    expect(getPartyStatus(db, campaign)[1]).toMatchObject({ off_stream: true, current_hp: 30 })

    const enc = Number(db.prepare('INSERT INTO encounters (campaign_id, name, status, round, current_turn_index) VALUES (?, ?, ?, 1, 0)').run(campaign, 'Acolytes', 'active').lastInsertRowid)
    db.prepare('INSERT INTO encounter_participants (encounter_id, entity_id, display_name, current_hp, max_hp, sort_order) VALUES (?, ?, ?, 9, 30, 0)').run(enc, henry, 'Henry Kidd')
    expect(await names()).toEqual(['Lyra Mossheart'])
    // Damage and the end of the fight don't bring them back
    changePartyStatus(db, henry, { current_hp: 5 })
    keepPartyStatusFromEncounter(db, enc)
    db.prepare('UPDATE encounters SET status = ? WHERE id = ?').run('finished', enc)
    expect(getPartyStatus(db, campaign)[1]).toMatchObject({ off_stream: true, current_hp: 5 })

    changePartyStatus(db, henry, { off_stream: false })
    expect(await names()).toEqual(['Lyra Mossheart', 'Henry Kidd'])
  })

  it('the strip shows the party status between fights and the encounter during one', async () => {
    setPartyStatus(db, lyra, { current_hp: 12, conditions: ['poisoned'] })
    const idle = await display<{ active: boolean, party: Array<{ name: string, hp: unknown, tags: Array<{ label: string }> }> }>('/display/party.json', { campaign })
    expect(idle.active).toBe(false)
    expect(idle.party[0]).toMatchObject({ name: 'Lyra Mossheart', hp: { current: 12, max: 40 }, tags: [{ label: 'Poisoned' }] })

    const enc = Number(db.prepare('INSERT INTO encounters (campaign_id, name, status, round, current_turn_index) VALUES (?, ?, ?, 1, 0)').run(campaign, 'Acolytes', 'active').lastInsertRowid)
    const p = Number(db.prepare('INSERT INTO encounter_participants (encounter_id, entity_id, display_name, current_hp, max_hp, sort_order) VALUES (?, ?, ?, 7, 40, 0)').run(enc, lyra, 'Lyra Mossheart').lastInsertRowid)
    db.prepare('INSERT INTO encounter_effects (participant_id, name, duration_type) VALUES (?, ?, ?)').run(p, 'prone', 'manual')
    const fight = await display<typeof idle & { party: Array<{ current: boolean }> }>('/display/party.json', { campaign })
    expect(fight.active).toBe(true)
    expect(fight.party[0]).toMatchObject({ hp: { current: 7, max: 40 }, tags: [{ label: 'Prone' }], current: true })
    expect(fight.party[1]).toMatchObject({ name: 'Henry Kidd', hp: { current: 30, max: 30 } })

    // Ending the fight: Lyra keeps 7 HP and is prone
    keepPartyStatusFromEncounter(db, enc)
    expect(getPartyStatus(db, campaign)[0]).toMatchObject({ current_hp: 7, conditions: ['prone'] })
    expect(getPartyStatus(db, campaign)[1]).toMatchObject({ current_hp: 30 })
    void henry
  })
})
