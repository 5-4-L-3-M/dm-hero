import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { applyCustom, changedLooks, cleanCustom, DEFAULT_LOOKS, LOOK_GROUPS, LOOKS, mergeLooks, newKey } from '../../types/looks'
import { conditionFor } from '../../types/combat-conditions'
import { ICON_CHOICES } from '../../types/icon-choices'
import { SKIES, skyArt } from '../../types/skies'
import { ICON_PATHS } from '../../server/utils/iconPaths'
import { splitTerms } from '../../app/utils/gameTerms'
import { ENTITY_COLORS } from '../../app/utils/entityColors'
import { readCustom, saveCustom } from '../../server/utils/customize'
import { changeNow } from '../../server/utils/now'
import { currentWeather } from '../../server/utils/share/info'
import { getTestDb } from '../utils/test-db'

let db: Database.Database
beforeAll(() => {
  db = getTestDb()
})
beforeEach(() => applyCustom({}))
afterEach(() => applyCustom({}))

describe('the DM\'s own names, colors and pictures', () => {
  it('keeps order, own entries and changes, and saves only what differs', () => {
    const saved = cleanCustom({ weather: [{ key: 'ash', name: 'Ash fall', sky: 'ash', color: '#a08b76' }, { key: 'rain', name: 'Drizzle' }, { key: 'fog', hidden: true }] })
    const list = mergeLooks('weather', saved.weather)
    expect(list.slice(0, 3).map(l => l.key)).toEqual(['ash', 'rain', 'fog'])
    expect(list[0]).toMatchObject({ own: true, name: 'Ash fall', sky: 'ash' })
    expect(list[1]).toMatchObject({ name: 'Drizzle', color: '#4f8fe0', sky: 'rain' })
    // The rest of the app's own weather is still there
    expect(list).toHaveLength(DEFAULT_LOOKS.weather.length + 1)
    const changed = changedLooks('weather', list)!
    expect(changed[1]).toEqual({ key: 'rain', name: 'Drizzle' })
    expect(mergeLooks('weather', changed)).toEqual(list)
  })

  it('saves nothing when nothing differs', () => {
    for (const g of LOOK_GROUPS) expect(changedLooks(g, mergeLooks(g, undefined))).toBeNull()
  })

  it('drops what makes no sense', () => {
    const c = cleanCustom({ weather: [{ key: 'x' }, { key: 'y', name: 'Y', color: 'red', icon: '<b>', sky: 'nope' }, { key: 'y', name: 'twice' }], kinds: [{ key: 'mine', name: 'Mine' }], zoom: 9, spacing: 'huge' })
    expect(c).toEqual({ weather: [{ key: 'y', name: 'Y', own: true }], kinds: [] })
  })

  it('gives something new a key of its own', () => {
    expect(newKey('conditions', 'Blinded')).toBe('blinded-2')
    expect(newKey('weather', 'Blood Rain!')).toBe('blood-rain')
  })

  it('changes conditions, text pills and colors everywhere at once', () => {
    applyCustom(cleanCustom({ conditions: [{ key: 'hexed', name: 'Hexed', color: '#7a5cc0', icon: 'mdi-skull' }], kinds: [{ key: 'npc', color: '#112233' }] }))
    expect(conditionFor('Hexed')?.color).toBe('#7a5cc0')
    expect(splitTerms('DC 13 or hexed for 1 hour').some(p => p.term?.kind === 'condition' && p.text === 'hexed')).toBe(true)
    expect(ENTITY_COLORS.npc).toBe('#112233')
    applyCustom({})
    expect(conditionFor('Hexed')).toBeNull()
    expect(LOOKS.conditions).toHaveLength(DEFAULT_LOOKS.conditions.length)
  })

  it('has a drawing for every weather and time, and a stream picture for every icon to pick', () => {
    for (const l of [...DEFAULT_LOOKS.weather, ...DEFAULT_LOOKS.times]) expect(SKIES).toContain(l.sky)
    for (const s of SKIES) expect(skyArt(s).lines).not.toMatch(/NaN|undefined/)
    for (const i of ICON_CHOICES) expect(ICON_PATHS[i.replace('mdi-', '')]).toBeTruthy()
  })
})

describe('own weather in the calendar and on the stream', () => {
  it('can be set, shows its own name, and reaches players as a kind they know', () => {
    const campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Skies').lastInsertRowid)
    db.prepare('INSERT INTO calendar_config (campaign_id, current_year, current_month, current_day) VALUES (?, 1, 1, 1)').run(campaign)
    db.prepare('INSERT INTO calendar_months (campaign_id, name, days, sort_order) VALUES (?, ?, 30, 0)').run(campaign, 'First')
    expect(changeNow(db, campaign, { weather: { type: 'ash' } }).weather).toBeNull()

    saveCustom(db, { weather: [{ key: 'ash', name: 'Ash fall', sky: 'ash' }], times: [{ key: 'witching', name: 'Witching hour', sky: 'eclipse' }] })
    const now = changeNow(db, campaign, { weather: { type: 'ash', temperature: 4 }, time: 'witching' })
    expect(now.weather).toMatchObject({ type: 'ash', temperature: 4, look: { name: 'Ash fall' } })
    expect(now.timeLook?.name).toBe('Witching hour')
    expect(currentWeather(db, campaign)?.type).toBe('cloudy')

    saveCustom(db, { weather: null, times: null })
    expect(readCustom(db)).toEqual({})
    expect(changeNow(db, campaign, {}).weather).toBeNull()
  })
})
