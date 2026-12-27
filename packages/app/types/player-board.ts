/** The boards players see on the stream where the map is. Positions are in % of the board, which has the shape of its spot in OBS. */
export const CARD_KINDS = ['photo', 'note', 'money', 'wanted', 'missing'] as const
export type CardKind = typeof CARD_KINDS[number]
export const isPoster = (kind: CardKind) => kind === 'wanted' || kind === 'missing'
/** What a poster says until the DM types something else */
export const POSTER_WORDS = { wanted: { head: 'WANTED', stamp: 'CAUGHT' }, missing: { head: 'MISSING', stamp: 'FOUND' } } as const
export const BOARD_LOOKS = ['cork', 'wood', 'planks', 'stone', 'parchment', 'velvet', 'slate', 'felt'] as const
export type BoardLook = typeof BOARD_LOOKS[number]
export const NOTE_COLORS = ['#f1d873', '#a9cfe3', '#b9d9a6', '#efb0a6', '#d3bfe6', '#f3ead6'] as const

/** Pins and strings; none picked = the first */
export const PIN_COLORS = ['#cf3a32', '#e07b2e', '#e3b32c', '#4f9a4a', '#3f7fc4', '#8d5cc2', '#efe9dc', '#2f3036'] as const

/** What a card can show or keep back, in the order the switches stand */
export const CARD_PARTS = ['picture', 'name', 'info', 'amount'] as const
export type CardPart = typeof CARD_PARTS[number]
export const PARTS_OF: Record<CardKind, CardPart[]> = {
  photo: ['picture', 'name', 'info'],
  note: [],
  money: ['name', 'amount', 'info'],
  wanted: ['picture', 'name', 'amount', 'info'],
  missing: ['picture', 'name', 'info', 'amount'],
}

export interface PlayerBoard {
  id: number
  name: string
  look: BoardLook
  /** A picture behind the cards, instead of the look */
  image: string | null
  sort_order: number
}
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
  /** The DM's own words under the picture. Players see these; the real name stays its own switch. */
  caption: string | null
  /** A poster's headline; null = what its kind says */
  head: string | null
  /** Across a poster: FOUND, CAUGHT… */
  stamp: string | null
  color: string | null
  /** Color of its pin */
  pin: string | null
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
  /** A photo without the red pin; without the paper only the picture itself is left */
  no_pin: boolean
  no_paper: boolean
}
export interface CardString { id: number, a: number, b: number, color: string | null }
export interface LiveBoard { kind: 'board' | 'quest', board_id: number }
export interface PlayerBoards {
  boards: PlayerBoard[]
  cards: PlayerCard[]
  strings: CardString[]
  /** null = the map */
  live: LiveBoard | null
  /** Width by height of the board's spot in OBS */
  ratio: number
}

export const cardName = (c: Pick<PlayerCard, 'title' | 'entity_name'>) => c.title ?? c.entity_name ?? ''
/** "old-stone_bridge.png" is "Old stone bridge"; names a camera, browser or painter made up say nothing */
export function nameOfFile(file: string): string | null {
  const name = file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s*\(\d+\)$/, '').replace(/\s+/g, ' ').trim()
  const words = name.split(' ')
  if (/^(img|image|dsc|dcim|pxl|photo|picture|screenshot|screen shot|unnamed|untitled|download|doc|gemini generated|chatgpt|dall)\b/i.test(name)) return null
  if (!/[a-z\u00c0-\uffff]{3}/i.test(name) || words.some(w => w.length > 7 && /\d/.test(w) && /^[\da-z]+$/i.test(w))) return null
  return (name[0]!.toUpperCase() + name.slice(1)).slice(0, 80)
}
/** What the card looks like. Only a photo can lose its pin and paper; as a poster it has them again. */
export const cardClass = (c: { kind: CardKind, no_pin: boolean, no_paper: boolean }) =>
  `pb-card pb-card--${c.kind}${c.kind === 'photo' && c.no_pin ? ' pb-nopin' : ''}${c.kind === 'photo' && c.no_paper ? ' pb-bare' : ''}`
export const cardImage = (c: Pick<PlayerCard, 'image' | 'entity_image'>) => c.image ?? c.entity_image

/** What to draw where a picture would be: only the kind of thing, nothing about which one */
export type CardShape = 'person' | 'place' | 'item' | 'other'
export const cardShape = (c: Pick<PlayerCard, 'kind' | 'entity_type'>): CardShape =>
  isPoster(c.kind) || c.entity_type === 'NPC' || c.entity_type === 'Player' ? 'person' : c.entity_type === 'Location' ? 'place' : c.entity_type === 'Item' ? 'item' : 'other'

/** Do players see this card? One without a picture is an empty photo; only an empty note isn't there yet. */
export function isShown(c: PlayerCard): boolean {
  if (c.only_me) return false
  return c.kind !== 'note' || !!cardName(c)
}

/** A card as the stream gets it: only what's shown. What's kept back is just empty. */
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
  /** Drawn where the picture would be */
  shape: CardShape
  pin: string | null
  no_pin: boolean
  no_paper: boolean
  name: string
  caption: string
  head: string
  stamp: string
  amount: string
  info: string
}
export interface ShownBoard {
  /** map = show nothing, the map is under it */
  show: 'map' | 'board' | 'quest'
  look: BoardLook
  ratio: number
  /** Address of the picture that takes the look's place */
  backdrop: string | null
  quest: number | null
  cards: ShownCard[]
  strings: { a: number, b: number, color: string | null }[]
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

/** How far down a card hangs: never so high that its pin is cut off */
export const cardTop = (c: { y: number, w: number }, ratio: number) => Math.max(c.y, c.w * 0.055 * ratio)

/** The rope between two pins (in board units: 100 wide, 100 / ratio high), hanging a little */
export function stringPath(a: { x: number, y: number, w: number }, b: { x: number, y: number, w: number }, ratio: number): string {
  const [ax, ay, bx, by] = [a.x + a.w / 2, a.y / ratio, b.x + b.w / 2, b.y / ratio]
  const sag = Math.min(6, Math.hypot(bx - ax, by - ay) * 0.12)
  return `M${ax.toFixed(2)} ${ay.toFixed(2)}Q${((ax + bx) / 2).toFixed(2)} ${((ay + by) / 2 + sag * 2).toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)}`
}

/** Until OBS has said how big its spot is */
export const WIDE = 16 / 9

/** "50 gp", "12 gold", "3sp 4cp": typed as money */
export const isMoney = (text: string) => /^\d[\d.,]*\s*(?:[a-z]{1,8}\.?)?(?:[\s,]+\d+\s*[a-z]{1,8})*$/i.test(text.trim())
