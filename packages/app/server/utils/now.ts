import type Database from 'better-sqlite3'
import { displayWorld, type DisplayWorld } from './displayWorld'
import { entityInCampaign } from './storyBoard'
import { isTimeOfDay } from '../../types/time-of-day'
import { isWeatherType } from '../../types/weather'

export interface NowPatch {
  /** dawn … night; null = don't show a time */
  time?: string | null
  /** Today's weather, for the climate zone in use; temperature in °C */
  weather?: { type: string, temperature?: number | null }
  /** Move the calendar: +1 = next day, -1 = the day before */
  days?: number
  /** Location the party is at; null = nowhere in particular */
  place?: number | null
}

interface Calendar { current_year: number, current_month: number, current_day: number, leap_year_interval: number, leap_year_month: number, leap_year_extra_days: number }

/** The date some days on (or back), with the calendar's own months and leap years */
export function shiftDate(cfg: Calendar, months: Array<{ days: number }>, by: number): { year: number, month: number, day: number } {
  let { current_year: year, current_month: month, current_day: day } = cfg
  const length = (y: number, m: number) => Math.max(1, (months[m - 1]?.days || 0)
    + (cfg.leap_year_interval > 0 && y % cfg.leap_year_interval === 0 && cfg.leap_year_month === m ? cfg.leap_year_extra_days || 0 : 0))
  for (let i = 0; i < Math.abs(by); i++) {
    if (by > 0) {
      if (++day > length(year, month)) {
        day = 1
        if (++month > months.length) {
          month = 1
          year++
        }
      }
    }
    else if (--day < 1) {
      if (month === 1 && year <= 1) return { year: 1, month: 1, day: 1 }
      if (--month < 1) {
        month = months.length
        year--
      }
      day = length(year, month)
    }
  }
  return { year, month, day }
}

/** Change the time, the weather or the day the party is in; returns what's shown now */
export function changeNow(db: Database.Database, campaignId: number, patch: NowPatch): DisplayWorld {
  db.transaction(() => {
    if (patch.place !== undefined) {
      const place = patch.place === null ? null : entityInCampaign(db, campaignId, patch.place, 'Location')
      if (patch.place && !place) throw createError({ statusCode: 400, message: 'That location is not in this campaign' })
      db.prepare(`
        INSERT INTO story_board_settings (campaign_id, party_location_id) VALUES (?, ?)
        ON CONFLICT(campaign_id) DO UPDATE SET party_location_id = excluded.party_location_id
      `).run(campaignId, place)
    }
    const cfg = db.prepare('SELECT current_year, current_month, current_day, leap_year_interval, leap_year_month, leap_year_extra_days FROM calendar_config WHERE campaign_id = ?').get(campaignId) as Calendar | undefined
    if (patch.time !== undefined) {
      const time = isTimeOfDay(patch.time) ? patch.time : null
      if (!cfg) db.prepare('INSERT INTO calendar_config (campaign_id, time_of_day) VALUES (?, ?)').run(campaignId, time)
      else db.prepare('UPDATE calendar_config SET time_of_day = ?, updated_at = CURRENT_TIMESTAMP WHERE campaign_id = ?').run(time, campaignId)
    }
    if (!cfg) return

    const by = Math.trunc(Number(patch.days) || 0)
    if (by && Math.abs(by) <= 400) {
      const months = db.prepare('SELECT days FROM calendar_months WHERE campaign_id = ? ORDER BY sort_order').all(campaignId) as Array<{ days: number }>
      if (months.length) {
        const d = shiftDate(cfg, months, by)
        db.prepare('UPDATE calendar_config SET current_year = ?, current_month = ?, current_day = ?, updated_at = CURRENT_TIMESTAMP WHERE campaign_id = ?').run(d.year, d.month, d.day, campaignId)
        Object.assign(cfg, { current_year: d.year, current_month: d.month, current_day: d.day })
      }
    }

    if (patch.weather && isWeatherType(patch.weather.type)) {
      const zone = (db.prepare('SELECT active_climate_zone_id AS id FROM campaigns WHERE id = ?').get(campaignId) as { id: number | null } | undefined)?.id ?? null
      const temp = patch.weather.temperature
      const row = db.prepare('SELECT id, temperature FROM calendar_weather WHERE campaign_id = ? AND year = ? AND month = ? AND day = ? AND zone_id IS ?')
        .get(campaignId, cfg.current_year, cfg.current_month, cfg.current_day, zone) as { id: number, temperature: number | null } | undefined
      // No temperature sent: keep the one that was there
      const t = temp === undefined ? row?.temperature ?? null : temp === null || !Number.isFinite(Number(temp)) ? null : Number(temp)
      if (row) db.prepare('UPDATE calendar_weather SET weather_type = ?, temperature = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(patch.weather.type, t, row.id)
      else db.prepare('INSERT INTO calendar_weather (campaign_id, zone_id, year, month, day, weather_type, temperature) VALUES (?, ?, ?, ?, ?, ?, ?)').run(campaignId, zone, cfg.current_year, cfg.current_month, cfg.current_day, patch.weather.type, t)
    }
  })()
  return displayWorld(db, campaignId)
}
