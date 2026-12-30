import { dispatchSubRoute, type SubRoutes } from '../../utils/subRouter'
import { getDb } from '../../utils/db'
import { barter, undoBarter, type Barter } from '../../utils/barter'
import { buyFromPlayer, orderShopItems, rethrowShopError, sellOffers, shopStalls } from '../../utils/shop'

/**
 * Selling loot to a shop, and the order things stand in:
 *   GET  /api/shop/offers?locationId&playerId → the character's items with this shop's offer
 *   POST /api/shop/buy { locationId, playerId, relationId, quantity?, priceEachCp?, addToStock? }
 *   POST /api/shop/order { locationId, ids } → the shop's items in this order
 *   GET  /api/shop/stalls?locationId → a market's stalls (places inside it that sell), empty when it sells things itself
 *   POST /api/shop/barter { locationId, playerId, give: [{ relation_id, quantity, worth_cp? }], get: [{ shop_item_id, quantity }], give_cp, get_cp } → both sides at once
 *   POST /api/shop/unbarter { id } → everything back
 */
export const shopRoutes: SubRoutes = {
  offers: {
    GET: defineEventHandler((event) => {
      const q = getQuery(event)
      try {
        return sellOffers(getDb(), Number(q.locationId), Number(q.playerId))
      }
      catch (e) {
        rethrowShopError(e)
      }
    }),
  },
  order: {
    POST: defineEventHandler(async (event) => {
      const b = await readBody<{ locationId: number, ids: number[] }>(event)
      if (!Array.isArray(b?.ids)) throw createError({ statusCode: 400, message: 'ids is required' })
      orderShopItems(getDb(), Number(b.locationId), b.ids)
      return { success: true }
    }),
  },
  stalls: { GET: defineEventHandler(event => shopStalls(getDb(), Number(getQuery(event).locationId))) },
  barter: {
    POST: defineEventHandler(async (event) => {
      try {
        return barter(getDb(), await readBody<Barter>(event) ?? {} as Barter)
      }
      catch (e) {
        rethrowShopError(e)
      }
    }),
  },
  unbarter: {
    POST: defineEventHandler(async (event) => {
      try {
        return undoBarter(getDb(), String((await readBody<{ id?: string }>(event))?.id ?? ''))
      }
      catch (e) {
        rethrowShopError(e)
      }
    }),
  },
  buy: {
    POST: defineEventHandler(async (event) => {
      const b = await readBody<{ locationId: number, playerId: number, relationId: number, quantity?: number, priceEachCp?: number | null, addToStock?: boolean }>(event)
      try {
        return buyFromPlayer(getDb(), {
          locationId: Number(b?.locationId),
          playerId: Number(b?.playerId),
          relationId: Number(b?.relationId),
          quantity: b?.quantity,
          priceEachCp: b?.priceEachCp === undefined || b?.priceEachCp === null ? null : Number(b.priceEachCp),
          addToStock: b?.addToStock,
        })
      }
      catch (e) {
        rethrowShopError(e)
      }
    }),
  },
}

export default defineEventHandler(event => dispatchSubRoute(event, shopRoutes, getRouterParam(event, 'path') ?? ''))
