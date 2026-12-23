/** What an event looks like: a picture and a color per type */
export const EVENT_LOOKS: Record<string, { icon: string, color: string }> = {
  custom: { icon: 'mdi-star-four-points', color: '#8b98a5' },
  birthday: { icon: 'mdi-cake-variant', color: '#d56a9c' },
  death: { icon: 'mdi-skull', color: '#b84a4a' },
  holiday: { icon: 'mdi-party-popper', color: '#3fa777' },
  session: { icon: 'mdi-book-open-page-variant', color: '#4f8fe0' },
  festival: { icon: 'mdi-firework', color: '#d19a2a' },
  war: { icon: 'mdi-sword-cross', color: '#e5704b' },
  founding: { icon: 'mdi-castle', color: '#b07cd8' },
  world: { icon: 'mdi-earth', color: '#2fa8b5' },
}
export const SESSION_COLOR = EVENT_LOOKS.session!.color

/** An event's own color wins over its type's */
export function eventLook(e: { event_type: string, color?: string | null }) {
  const look = EVENT_LOOKS[e.event_type] ?? EVENT_LOOKS.custom!
  return { icon: look.icon, color: e.color && /^#[0-9a-f]{6}$/i.test(e.color) ? e.color : look.color }
}

export interface CalendarEvent {
  id: number
  title: string
  description: string | null
  event_type: string
  year: number | null
  month: number
  day: number
  is_recurring: number
  color: string | null
  linked_entities?: { id: number, entity_id: number, entity_type: string | null, entity_name: string, entity_deleted: boolean | number }[]
}
/** Enough to start a new event on a day */
export type EventDraft = Pick<CalendarEvent, 'year' | 'month' | 'day'>
