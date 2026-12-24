/** The boards players see on the stream where the map is. Positions are in % of a 16:9 board. */
export const CARD_KINDS = ['photo', 'note', 'money', 'wanted'] as const
export type CardKind = typeof CARD_KINDS[number]
export const BOARD_LOOKS = ['cork', 'slate', 'felt', 'parchment'] as const
export type BoardLook = typeof BOARD_LOOKS[number]
export const NOTE_COLORS = ['#f1d873', '#a9cfe3', '#b9d9a6', '#efb0a6', '#d3bfe6', '#f3ead6'] as const

/** What a card can show or keep back, in the order the switches stand */
export const CARD_PARTS = ['picture', 'name', 'info', 'amount'] as const
export type CardPart = typeof CARD_PARTS[number]
export const PARTS_OF: Record<CardKind, CardPart[]> = {
  photo: ['picture', 'name', 'info'],
  note: [],
  money: ['name', 'amount', 'info'],
  wanted: ['picture', 'name', 'amount', 'info'],
}

export interface PlayerBoard { id: number, name: string, look: BoardLook, sort_order: number }
export interface PlayerCard {
  id: number
  /** null = On deck */
  board_id: number | null
  kind: CardKind
  entity_id: number | null
  /** What the entry is called right now; only the DM's side ever gets this */
  entity_name: string | null
  entity_type: string | null
  entity_image: string | null
  /** A picture of its own, instead of the entry's */
  image: string | null
  /** null = the entry's name */
  title: string | null
  info: string | null
  amount: string | null
  color: string | null
  x: number
  y: number
  w: number
  turn: number
  z: number
  show_picture: boolean
  show_name: boolean
  show_info: boolean
  show_amount: boolean
  only_me: boolean
  /** Stays where it is */
  pinned: boolean
}
export interface CardString { id: number, a: number, b: number }
export interface LiveBoard { kind: 'board' | 'quest', board_id: number }
export interface PlayerBoards {
  boards: PlayerBoard[]
  cards: PlayerCard[]
  strings: CardString[]
  /** null = the map */
  live: LiveBoard | null
}

export const cardName = (c: Pick<PlayerCard, 'title' | 'entity_name'>) => c.title ?? c.entity_name ?? ''
export const cardImage = (c: Pick<PlayerCard, 'image' | 'entity_image'>) => c.image ?? c.entity_image

/** Is there anything on it players can see? Without that it isn't on the stream at all. */
export function isShown(c: PlayerCard): boolean {
  if (c.only_me) return false
  if (c.kind === 'note') return !!cardName(c)
  if (c.kind !== 'photo') return true
  return (c.show_picture && !!cardImage(c)) || (c.show_name && !!cardName(c)) || (c.show_info && !!c.info)
}

/** A card as the stream gets it: only what's shown, "?" for a name or amount that's kept back */
export interface ShownCard {
  id: number
  kind: CardKind
  x: number
  y: number
  w: number
  turn: number
  z: number
  color: string | null
  picture: string | null
  /** A "?" where the picture would be */
  blank: boolean
  name: string
  amount: string
  info: string
}
export interface ShownBoard {
  /** map = show nothing, the map is under it */
  show: 'map' | 'board' | 'quest'
  look: BoardLook
  quest: number | null
  cards: ShownCard[]
  strings: { a: number, b: number }[]
}

/** The spot furthest from everything that's on the board already */
export function freeSpot(taken: { x: number, y: number, w: number }[], w: number): { x: number, y: number } {
  let best = { x: 4, y: 7 }
  let most = -1
  for (const y of [7, 50, 28]) {
    for (let x = 4; x + w <= 96; x += 5) {
      const away = Math.min(200, ...taken.map(t => Math.hypot(t.x + t.w / 2 - x - w / 2, t.y - y)))
      if (away > most + 0.5) {
        most = away
        best = { x, y }
      }
    }
  }
  return best
}

/** The rope between two pins (in board units, 100 × 56.25), hanging a little */
export function stringPath(a: { x: number, y: number, w: number }, b: { x: number, y: number, w: number }): string {
  const [ax, ay, bx, by] = [a.x + a.w / 2, a.y * 0.5625, b.x + b.w / 2, b.y * 0.5625]
  const sag = Math.min(6, Math.hypot(bx - ax, by - ay) * 0.12)
  return `M${ax.toFixed(2)} ${ay.toFixed(2)}Q${((ax + bx) / 2).toFixed(2)} ${((ay + by) / 2 + sag * 2).toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)}`
}

/** "50 gp", "12 gold", "3sp 4cp": typed as money */
export const isMoney = (text: string) => /^\d[\d.,]*\s*(?:[a-z]{1,8}\.?)?(?:[\s,]+\d+\s*[a-z]{1,8})*$/i.test(text.trim())
