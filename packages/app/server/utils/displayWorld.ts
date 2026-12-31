import type Database from 'better-sqlite3'
import { todaysWeather } from './share/info'
import { isTimeOfDay, timesOfDay, type TimeOfDay } from '../../types/time-of-day'
import { isWeatherType } from '../../types/weather'
import { lookFor, NEW_LOOK, type LookGroup } from '../../types/looks'
import { skyArt } from '../../types/skies'
import { plainSeason, seasonLook, seasonOn } from '../../types/seasons'
import type { CalendarSeason } from '../../types/calendar'
import { ICON_PATHS } from './iconPaths'
import en from '../../i18n/locales/en.json'

/**
 * "Where & when" for the OBS displays: where the party is (Story Board party
 * marker), today's in-game date, today's weather and the moons. All of it is
 * player-safe: the same things the DM tells the table out loud.
 */
export interface DisplayWorld {
  campaign: number | null
  /** Party location from the Story Board, with its parent place (e.g. "Low-Fields", "Vaelrun") */
  place: { id: number, name: string, parent: string | null } | null
  /** No calendar set up → null */
  date: { day: number, month: string, year: number, weekday: string | null, era: string | null } | null
  /** By the world's own name, with the plain one ("Summer") when that says something else. No seasons set up → null */
  season: { name: string, plain: string | null, icon: string, color: string, path: string } | null
  /** Set on the party bar; null = not shown */
  time: TimeOfDay | null
  timeLook: (SkyLook & DayStep) | null
  /** Nothing rolled for today → null. Temperature is in °C, as stored */
  weather: { type: string, temperature: number | null, look: SkyLook } | null
  moons: Array<{ name: string, phase: MoonPhase }>
}

/** Where on the arc the sun is: which of the day's stops. At night it's the moon, on an arc of its own */
export interface DayStep { night: boolean, at: number, stops: number }
export function dayStep(time: string): DayStep {
  const dark = (l: { key: string, sky?: string }) => l.key === 'night' || ['night', 'bloodMoon', 'eclipse'].includes(l.sky ?? '')
  const now = lookFor('times', time)
  const night = !!now && dark(now)
  const all = timesOfDay().filter(l => dark(l) === night)
  // One that's been hidden since still counts as being on now
  if (now && !all.some(l => l.key === time)) return { night, at: 0, stops: 1 }
  return { night, at: Math.max(0, all.findIndex(l => l.key === time)), stops: Math.max(1, all.length) }
}

/** Name, color and drawing, ready for a page without the app's code */
export interface SkyLook { key: string, name: string, color: string, paint: string, lines: string }

function skyLook(group: Extract<LookGroup, 'weather' | 'times'>, type: string): SkyLook {
  const l = lookFor(group, type)
  const words: Record<string, string> = group === 'weather' ? en.calendar.weather.types : en.party.times
  return { key: type.replace(/[^\w-]/g, ''), name: l?.name || words[type] || type, color: l?.color ?? NEW_LOOK[group].color, ...skyArt(l?.sky ?? 'cloudy') }
}

export const MOON_PHASES = ['new', 'waxingCrescent', 'firstQuarter', 'waxingGibbous', 'full', 'waningGibbous', 'lastQuarter', 'waningCrescent'] as const
export type MoonPhase = typeof MOON_PHASES[number]

interface Moon { name: string, cycle_days: number, full_moon_duration: number | null, new_moon_duration: number | null, phase_offset: number | null }

/** Same phase split as the calendar page: set new/full lengths, the other six share the rest */
export function moonPhase(dayInCycle: number, moon: Pick<Moon, 'cycle_days' | 'full_moon_duration' | 'new_moon_duration'>): MoonPhase {
  const cycle = moon.cycle_days
  const newDays = moon.new_moon_duration || 1
  const fullDays = moon.full_moon_duration || 1
  const step = (cycle - newDays - fullDays) / 6
  const ends = [newDays, newDays + step, newDays + step * 2, newDays + step * 3, newDays + step * 3 + fullDays, newDays + step * 4 + fullDays, newDays + step * 5 + fullDays, cycle]
  const i = ends.findIndex(end => dayInCycle < end)
  return MOON_PHASES[i < 0 ? 0 : i]!
}

/** Campaign to show: the one asked for, else the one with the latest fight, else the newest */
function pickCampaign(db: Database.Database, asked: number | null): number | null {
  if (asked) return asked
  const fromFight = db.prepare('SELECT campaign_id FROM encounters WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 1').get() as { campaign_id: number } | undefined
  if (fromFight) return fromFight.campaign_id
  const newest = db.prepare('SELECT id FROM campaigns ORDER BY id DESC LIMIT 1').get() as { id: number } | undefined
  return newest?.id ?? null
}

export function displayWorld(db: Database.Database, askedCampaign: number | null): DisplayWorld {
  const campaign = pickCampaign(db, askedCampaign)
  const out: DisplayWorld = { campaign, place: null, date: null, season: null, time: null, timeLook: null, weather: null, moons: [] }
  if (!campaign) return out

  const place = db.prepare(`
    SELECT e.id, e.name, p.name AS parent
    FROM story_board_settings s
    JOIN entities e ON e.id = s.party_location_id AND e.deleted_at IS NULL
    LEFT JOIN entities p ON p.id = e.parent_entity_id AND p.deleted_at IS NULL
    WHERE s.campaign_id = ?
  `).get(campaign) as { id: number, name: string, parent: string | null } | undefined
  if (place) out.place = { id: place.id, name: place.name, parent: place.parent ?? null }

  const cfg = db.prepare('SELECT current_year, current_month, current_day, era_name, leap_year_interval, leap_year_month, leap_year_extra_days, time_of_day FROM calendar_config WHERE campaign_id = ?').get(campaign) as
    { current_year: number, current_month: number, current_day: number, era_name: string | null, leap_year_interval: number, leap_year_month: number, leap_year_extra_days: number, time_of_day: string | null } | undefined
  const months = db.prepare('SELECT name, days FROM calendar_months WHERE campaign_id = ? ORDER BY sort_order').all(campaign) as Array<{ name: string, days: number }>
  if (cfg && isTimeOfDay(cfg.time_of_day)) {
    out.time = cfg.time_of_day
    out.timeLook = { ...skyLook('times', cfg.time_of_day), ...dayStep(cfg.time_of_day) }
  }
  if (!cfg || !months.length) return out

  // Days since the calendar's start, counted the way the calendar page counts them
  const leap = (y: number) => cfg.leap_year_interval > 0 && y % cfg.leap_year_interval === 0
  const monthDays = (y: number, i: number) => (months[i]?.days || 0) + (leap(y) && cfg.leap_year_month - 1 === i ? cfg.leap_year_extra_days || 0 : 0)
  const yearDays = months.reduce((s, m) => s + (m.days || 0), 0)
  let total = 0
  for (let y = 1; y < cfg.current_year; y++) total += yearDays + (leap(y) ? cfg.leap_year_extra_days || 0 : 0)
  for (let i = 0; i < cfg.current_month - 1; i++) total += monthDays(cfg.current_year, i)
  total += cfg.current_day

  const weekdays = db.prepare('SELECT name FROM calendar_weekdays WHERE campaign_id = ? ORDER BY sort_order').all(campaign) as Array<{ name: string }>
  out.date = {
    day: cfg.current_day,
    month: months[cfg.current_month - 1]?.name ?? '',
    year: cfg.current_year,
    weekday: weekdays.length ? weekdays[(total - 1) % weekdays.length]!.name : null,
    era: cfg.era_name || null,
  }

  const seasons = db.prepare('SELECT * FROM calendar_seasons WHERE campaign_id = ?').all(campaign) as CalendarSeason[]
  const season = seasonOn(seasons, cfg.current_month, cfg.current_day)
  if (season) {
    const { icon, color, plain } = seasonLook(season)
    out.season = { name: season.name, plain: plainSeason(season.name, plain), icon, color, path: ICON_PATHS[icon.replace('mdi-', '')] ?? '' }
  }

  const moons = db.prepare('SELECT name, cycle_days, full_moon_duration, new_moon_duration, phase_offset FROM calendar_moons WHERE campaign_id = ?').all(campaign) as Moon[]
  out.moons = moons.filter(m => m.cycle_days > 0).map(m => ({ name: m.name, phase: moonPhase((total + (m.phase_offset || 0)) % m.cycle_days, m) }))

  const w = todaysWeather(db, campaign)
  if (w && isWeatherType(w.type)) out.weather = { type: w.type, temperature: w.temperature, look: skyLook('weather', w.type) }
  return out
}
