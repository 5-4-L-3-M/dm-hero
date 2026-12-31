import type { CalendarSeason, WeatherType } from './calendar'

type Start = Pick<CalendarSeason, 'start_month' | 'start_day'>

/** Each kind of season has one symbol and one color, whatever the world calls it */
export const SEASON_LOOKS: Record<WeatherType, { icon: string, color: string, plain: string }> = {
  spring: { icon: 'mdi-flower-tulip', color: '#7ccf6e', plain: 'Spring' },
  summer: { icon: 'mdi-white-balance-sunny', color: '#ffc83d', plain: 'Summer' },
  autumn: { icon: 'mdi-leaf-maple', color: '#ee8245', plain: 'Autumn' },
  winter: { icon: 'mdi-snowflake', color: '#8fd0f5', plain: 'Winter' },
}

export function seasonLook(season: Pick<CalendarSeason, 'weather_type' | 'icon' | 'color'>) {
  const look = SEASON_LOOKS[season.weather_type] ?? SEASON_LOOKS.summer
  return { ...look, icon: season.icon || look.icon, color: season.color || look.color }
}

/** "Summer" beside a name like "Estival"; nothing when the name already says it */
export function plainSeason(name: string, plain: string): string | null {
  return name.toLowerCase().includes(plain.toLowerCase()) ? null : plain
}

const byStart = <T extends Start>(seasons: T[]) => [...seasons].sort((a, b) => a.start_month - b.start_month || a.start_day - b.start_day)

/** The season on a day. Before the year's first start it's still last year's last one */
export function seasonOn<T extends Start>(seasons: T[], month: number, day: number): T | null {
  const sorted = byStart(seasons)
  return sorted.filter(s => s.start_month < month || (s.start_month === month && s.start_day <= day)).at(-1) ?? sorted.at(-1) ?? null
}

/** The year cut into its seasons, in days from the first one. A season over New Year has a part at both ends */
export function seasonBands<T extends Start>(seasons: T[], monthDays: number[]): Array<{ season: T, from: number, days: number }> {
  const total = monthDays.reduce((s, d) => s + d, 0)
  const sorted = byStart(seasons).filter(s => s.start_month <= monthDays.length)
  if (!sorted.length || !total) return []
  const at = sorted.map(season => ({ season, from: dayOfYear(monthDays, season.start_month, season.start_day) }))
  if (at[0]!.from > 0) at.unshift({ season: at.at(-1)!.season, from: 0 })
  return at.map((b, i) => ({ ...b, days: (at[i + 1]?.from ?? total) - b.from })).filter(b => b.days > 0)
}

/** Days before this one in its year: the first day is 0 */
export const dayOfYear = (monthDays: number[], month: number, day: number) => monthDays.slice(0, month - 1).reduce((s, d) => s + d, 0) + day - 1
