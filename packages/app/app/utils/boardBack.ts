import type { PlayerBoard } from '~~/types/player-board'

/** What lies behind the cards: the board's own picture, else its look */
export const boardBack = (b: Pick<PlayerBoard, 'look' | 'image'>) => ({
  class: `pb--${b.look}`,
  style: b.image ? { background: `url("/uploads/${encodeURI(b.image)}") center / cover` } : undefined,
})
