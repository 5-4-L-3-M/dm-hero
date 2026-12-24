import { cardFromDescription, type CardSlot } from './cards'
import { withoutGoldLine } from './player'

/** Ids an entry is tied to, for the filters on the lists */
export interface EntityLinks { places: number[], players: number[], factions: number[] }

export interface NamedPlace { id: number, name: string, /** The place it's in */ inside: string | null }

/** What a small preview card shows about one entry */
export interface EntityPeek {
  id: number
  type: string
  name: string
  description: string | null
  image_url: string | null
  metadata: Record<string, unknown>
  place: NamedPlace | null
  factions: { id: number, name: string, relation?: string }[]
  leader: string | null
  owners: { id: number, name: string, relation?: string }[]
  givers: { id: number, name: string }[]
}

/** A line longer than this isn't a tagline any more */
export const TAGLINE_MAX = 180

/**
 * The short description: the first line somebody wrote as a sentence, or its
 * first sentence when the line runs long. Always whole, never cut with dots;
 * when there is no short one, there is none.
 */
export function tagline(description: string | null | undefined, slots: CardSlot[], plain: (line: string) => string = l => l): string {
  const { rest } = cardFromDescription(withoutGoldLine(description), slots)
  for (const raw of (rest ?? '').split('\n')) {
    const line = plain(raw).trim()
    // Headings, labels on their own and picture lines say nothing by themselves
    if (!/\p{L}{2}/u.test(line) || /^\s*#/.test(raw) || /:$/.test(line) || (line === line.toUpperCase() && line.length < 60)) continue
    if (line.length <= TAGLINE_MAX) return line
    const first = line.match(/^.{20,}?[.!?]["”’)]?(?=\s+["“(]?\p{Lu})/u)?.[0]
    return first && first.length <= TAGLINE_MAX ? first : ''
  }
  return ''
}

/** Someone at a place, with what they are there (from the roster) */
export interface PersonAt {
  id: number
  name: string
  image: string | null
  status: string | null
  roles: string[]
}
export interface PeopleAt { here: PersonAt[], tied: PersonAt[] }
