import { dispatchSubRoute, type SubRoutes } from '../../utils/subRouter'
import { getDb } from '../../utils/db'
import { buyFromPlayer, orderShopItems, rethrowShopError, sellOffers } from '../../utils/shop'

/**
 * Selling loot to a shop, and the order things stand in:
 *   GET  /api/shop/offers?locationId&playerId → the character's items with this shop's offer
 *   POST /api/shop/buy { locationId, playerId, relationId, quantity?, priceEachCp?, addToStock? }
 *   POST /api/shop/order { locationId, ids } → the shop's items in this order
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
