import { getDb } from '../utils/db'
import { listQuestItems, markQuestItem, moveLoot } from '../utils/loot'
import { ensureItemEntity, getCampaignDenominations, getEntityCampaignId, getShopItem, rethrowShopError } from '../utils/shop'
import type { LootMove } from '../../types/loot'

/**
 * GET /api/quest-items?campaignId=1          → every quest item, its quest and who has it
 * PUT /api/quest-items/:itemId { on, quest_id? }
 * PUT /api/quest-items/shop/:shopItemId …    → the same for a thing on a shelf (it gets an entry in Items if it has none)
 * POST /api/loot { moves }                   → items and coins change hands; answers what moved
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0]!
  const mark = path.match(/^\/api\/quest-items(?:\/(shop\/)?(\d+))?$/)
  if (!mark && path !== '/api/loot') return
  const db = getDb()
  try {
    if (!mark) {
      if (event.method !== 'POST') return
      const { moves } = await readBody<{ moves?: LootMove[] }>(event) ?? {}
      if (!Array.isArray(moves) || !moves.length || moves.length > 100) throw createError({ statusCode: 400, message: 'moves is required' })
      return { moves: moveLoot(db, moves) }
    }
    if (event.method === 'GET' && !mark[2]) return listQuestItems(db, Number(getQuery(event).campaignId))
    if (event.method !== 'PUT' || !mark[2]) return
    const body = await readBody<{ on?: boolean, quest_id?: number | null }>(event) ?? {}
    let id = Number(mark[2])
    if (mark[1]) {
      const row = getShopItem(db, id)
      const campaignId = row && getEntityCampaignId(db, row.location_id)
      if (!row || !campaignId) throw createError({ statusCode: 404, message: 'Shop item not found' })
      if (!row.item_id && body.on === false) return { ok: true, item_id: null }
      id = ensureItemEntity(db, row, campaignId, getCampaignDenominations(db, campaignId))
    }
    markQuestItem(db, id, body.on !== false, body.quest_id ?? null)
    return { ok: true, item_id: id }
  }
  catch (error) {
    rethrowShopError(error)
  }
})
