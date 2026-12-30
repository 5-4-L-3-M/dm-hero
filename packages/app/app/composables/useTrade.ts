import { WANTED_EXTRA, type SellOffer, type ShopItem, type TradeDraft } from '~~/types/shop'

/** One line on the counter */
export interface TradeThing {
  /** The bag's line, or the row on the shelf */
  id: number
  /** The item itself, for what players see */
  item_id: number | null
  name: string
  icon: string
  image: string | null
  quantity: number
  max: number
  /** One's worth (base coin), without what they pay extra; null = nobody knows yet */
  each: number | null
  /** They need it: counts for more */
  needed: boolean
  /** Percent on top when needed */
  extra: number
}
export interface TradeState { give: TradeThing[], get: TradeThing[], give_cp: number, get_cp: number }

export const worthOf = (l: TradeThing) => Math.round((l.each ?? 0) * (l.needed ? 1 + l.extra / 100 : 1)) * l.quantity
export const tradeSum = (lines: TradeThing[]) => lines.reduce((sum, l) => sum + worthOf(l), 0)

/** What lies on a shop's counter while two sides haggle over it */
export function useTrade() {
  const state = ref<TradeState>({ give: [], get: [], give_cp: 0, get_cp: 0 })
  const isEmpty = computed(() => !state.value.give.length && !state.value.get.length && !state.value.give_cp && !state.value.get_cp)
  function put(side: 'give' | 'get', line: TradeThing) {
    const there = state.value[side].find(l => l.id === line.id)
    if (!there) state.value[side].push(line)
    else if (there.quantity < there.max) there.quantity++
  }
  const offer = (o: SellOffer) => put('give', {
    id: o.relation_id, item_id: o.item_id, name: o.name, icon: o.icon_shown, image: o.image, quantity: 1, max: o.quantity,
    // A fixed price for what they need is the price already
    each: o.wanted === 0 ? o.trade_cp : o.value_cp, needed: !!o.wanted, extra: o.wanted || WANTED_EXTRA,
  })
  const ware = (row: ShopItem, price: number | null) => put('get', { id: row.id, item_id: row.item_id, name: row.name, icon: row.icon_shown, image: row.icon ? null : row.item_image, quantity: 1, max: row.stock ?? 99, each: price, needed: false, extra: 0 })
  function less(side: 'give' | 'get', id: number) {
    const line = state.value[side].find(l => l.id === id)
    if (line && line.quantity > 1) line.quantity--
    else state.value[side] = state.value[side].filter(l => l.id !== id)
  }
  const clear = () => (state.value = { give: [], get: [], give_cp: 0, get_cp: 0 })
  const count = (side: 'give' | 'get', id: number) => state.value[side].find(l => l.id === id)?.quantity ?? 0
  /** What the player board needs to know of it */
  const draft = (playerId: number, done: TradeDraft['done'] = null): TradeDraft => ({
    player_id: playerId, done, give_cp: state.value.give_cp, get_cp: state.value.get_cp,
    give: state.value.give.map(l => ({ id: l.item_id!, quantity: l.quantity, worth: l.each === null ? null : worthOf(l) })),
    get: state.value.get.map(l => ({ id: l.id, quantity: l.quantity, worth: l.each === null ? null : worthOf(l) })),
  })
  return { state, isEmpty, offer, ware, less, clear, count, draft }
}
