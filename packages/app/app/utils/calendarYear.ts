import type { CalendarSeason } from '~~/types/calendar'
import type { CalendarEvent } from './calendarEvents'

export interface YearDay {
  day: number
  weekday: string
  today: boolean
  season: CalendarSeason | null
  /** The season's first day */
  begins: boolean
  /** Moons that turn full on this day */
  moons: { name: string, color: string }[]
  sessions: { id: number, session_number: number | null, title: string }[]
  events: CalendarEvent[]
}
export interface YearMonth {
  month: number
  name: string
  /** Empty places before the first day */
  offset: number
  days: YearDay[]
}
