import type { H3Event } from 'h3'
import { getDb } from '../utils/db'
import { FIND_KINDS, addPlayerBoard, addPlayerCard, addString, changePlayerBoard, changePlayerCard, changeString, findForBoard, getPlayerBoards, removePlayerBoard, removePlayerCard, removeString, setLiveBoard } from '../utils/playerBoards'
import { addBoardShop, changeBoardShop, removeBoardShop, shopsToAdd } from '../utils/boardShop'
import { getLibrary, markPageSeen, setLivePage } from '../utils/shownPage'
import { requireCampaign } from '../utils/storyBoard'
import { dispatchSubRoute, type SubRoutes } from '../utils/subRouter'

/**
 * The boards players see where the map is, and "On deck" (cards with board_id null, only the DM sees them).
 *
 * GET    /api/player-board?campaignId              → { boards, cards, strings, live }
 * POST   /api/player-board/live { campaignId, kind: map|board|quest|shop, board_id } → what's on the stream
 * POST   /api/player-board/page { campaignId, document_id } → holds one written page up in front of it (null = down); PATCH /api/player-board/page/:id { seen }
 * POST   /api/player-board/boards { campaignId, name, look? }; PATCH { name, look, image (a picture behind the cards, null = the look) } / DELETE /api/player-board/boards/:id
 * POST   /api/player-board/cards { campaignId, kind: photo|note|money|wanted, board_id?, entity_id?, image?, title?, info?, amount?, caption? (players see it), color?, pin? (colors), x?, y?, w?, turn?, show_name? … }
 * PATCH  /api/player-board/cards/:id (show_picture, show_name, show_info, show_amount, only_me, pinned, no_pin, no_paper, x, y …) / DELETE
 * POST   /api/player-board/strings { a, b, color? } (card ids); PATCH { color } / DELETE /api/player-board/strings/:id
 * GET    /api/player-board/shops?campaignId&q  → shops that could stand beside the boards; POST { campaignId, location_id }; PATCH { show_name, trade, said } / DELETE /api/player-board/shops/:locationId
 * GET    /api/player-board/library?campaignId    → every document in the campaign, with the entry it belongs to
 * GET    /api/player-board/find?campaignId&q&kind  → people, places, items, money and pictures to put on it
 * Players get /display/player (see display.ts), which leaves out everything that isn't switched on.
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
const bodyOf = async (event: H3Event) => (await readBody<Record<string, unknown>>(event)) ?? {}
const id = (event: H3Event) => getRouterParam(event, 'id')
const fromQuery = (event: H3Event) => requireCampaign(getDb(), getQuery(event).campaignId)

const routes: SubRoutes = {
  '': { GET: defineEventHandler(event => getPlayerBoards(getDb(), fromQuery(event))) },
  'find': {
    GET: defineEventHandler((event) => {
      const { q, kind } = getQuery(event)
      return findForBoard(getDb(), fromQuery(event), String(q ?? '').slice(0, 100), FIND_KINDS.find(k => k === kind) ?? null)
    }),
  },
  'live': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      return setLiveBoard(getDb(), requireCampaign(getDb(), body.campaignId), body)
    }),
  },
  'library': { GET: defineEventHandler(event => getLibrary(getDb(), fromQuery(event))) },
  'page': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      return setLivePage(getDb(), requireCampaign(getDb(), body.campaignId), body.document_id)
    }),
  },
  'shops': {
    GET: defineEventHandler(event => shopsToAdd(getDb(), fromQuery(event), String(getQuery(event).q ?? '').slice(0, 100))),
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      return addBoardShop(getDb(), requireCampaign(getDb(), body.campaignId), body.location_id)
    }),
  },
  'shops/:id': {
    PATCH: defineEventHandler(async event => changeBoardShop(getDb(), id(event), await bodyOf(event))),
    DELETE: defineEventHandler(event => removeBoardShop(getDb(), id(event))),
  },
  'page/:id': { PATCH: defineEventHandler(async event => markPageSeen(getDb(), id(event), !!(await bodyOf(event)).seen)) },
  'boards': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      return addPlayerBoard(getDb(), requireCampaign(getDb(), body.campaignId), body)
    }),
  },
  'boards/:id': {
    PATCH: defineEventHandler(async event => changePlayerBoard(getDb(), id(event), await bodyOf(event))),
    DELETE: defineEventHandler(event => removePlayerBoard(getDb(), id(event))),
  },
  'cards': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      return addPlayerCard(getDb(), requireCampaign(getDb(), body.campaignId), body)
    }),
  },
  'cards/:id': {
    PATCH: defineEventHandler(async event => changePlayerCard(getDb(), id(event), await bodyOf(event))),
    DELETE: defineEventHandler(event => removePlayerCard(getDb(), id(event))),
  },
  'strings': { POST: defineEventHandler(async event => addString(getDb(), await bodyOf(event))) },
  'strings/:id': {
    PATCH: defineEventHandler(async event => changeString(getDb(), id(event), await bodyOf(event))),
    DELETE: defineEventHandler(event => removeString(getDb(), id(event))),
  },
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  if (/^\/api\/player-board(?:\/|$)/.test(path)) return dispatchSubRoute(event, routes, path.slice(17))
})
