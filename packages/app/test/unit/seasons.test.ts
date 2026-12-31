import { describe, expect, it } from 'vitest'
import { getTestDb } from '../utils/test-db'
import { displayWorld } from '../../server/utils/displayWorld'
import { changeNow } from '../../server/utils/now'
import { ICON_PATHS } from '../../server/utils/iconPaths'
import { plainSeason, SEASON_LOOKS, seasonBands, seasonOn } from '../../types/seasons'

const seasons = [
  { name: 'Embertide', start_month: 3, start_day: 10 },
  { name: 'Thaw', start_month: 1, start_day: 20 },
]

describe('which season a day is in', () => {
  it('changes on its first day, and the last one runs over New Year', () => {
    expect(seasonOn(seasons, 3, 9)?.name).toBe('Thaw')
    expect(seasonOn(seasons, 3, 10)?.name).toBe('Embertide')
    expect(seasonOn(seasons, 1, 19)?.name).toBe('Embertide')
    expect(seasonOn([], 1, 1)).toBeNull()
  })

  it('cuts the whole year, with the one over New Year at both ends', () => {
    const bands = seasonBands(seasons, [30, 30, 30, 30])
    expect(bands.map(b => [b.season.name, b.from, b.days])).toEqual([['Embertide', 0, 19], ['Thaw', 19, 50], ['Embertide', 69, 51]])
    expect(seasonBands(seasons, [])).toEqual([])
  })

  it('only says the plain word when the name doesn\'t', () => {
    expect(plainSeason('Embertide', 'Summer')).toBe('Summer')
    expect(plainSeason('High summer', 'Summer')).toBeNull()
  })

  it('has a stream picture for every kind', () => {
    for (const l of Object.values(SEASON_LOOKS)) expect(ICON_PATHS[l.icon.replace('mdi-', '')]).toBeTruthy()
  })
})

it('"Where & when" shows the season of the day, and moves on with it', () => {
  const db = getTestDb()
  const campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Seasons').lastInsertRowid)
  db.prepare('INSERT INTO calendar_config (campaign_id, current_year, current_month, current_day) VALUES (?, 1, 1, 19)').run(campaign)
  db.prepare('INSERT INTO calendar_months (campaign_id, name, days, sort_order) VALUES (?, ?, 30, 0)').run(campaign, 'First')
  expect(displayWorld(db, campaign).season).toBeNull()

  const add = db.prepare('INSERT INTO calendar_seasons (campaign_id, name, start_month, start_day, weather_type) VALUES (?, ?, 1, ?, ?)')
  add.run(campaign, 'Summer', 1, 'summer')
  add.run(campaign, 'Embertide', 20, 'autumn')
  expect(displayWorld(db, campaign).season).toMatchObject({ name: 'Summer', plain: null })
  expect(changeNow(db, campaign, { days: 1 }).season).toMatchObject({ name: 'Embertide', plain: 'Autumn', icon: 'mdi-leaf-maple' })
})
