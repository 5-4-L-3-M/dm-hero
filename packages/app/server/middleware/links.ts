import { dispatchSubRoute, type SubRoutes } from '../utils/subRouter'
import { getDb } from '../utils/db'
import { linksOf, peekAt } from '../utils/entityLinks'
import { requireCampaign } from '../utils/storyBoard'

/**
 * How entries hang together, in bulk:
 *   GET /api/links?campaignId → { [id]: { places, players, factions } } for the filters on the lists
 *   GET /api/links/peek/:id   → one entry with names, for the preview card
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
const routes: SubRoutes = {
  '': {
    GET: defineEventHandler((event) => {
      const db = getDb()
      return linksOf(db, requireCampaign(db, getQuery(event).campaignId))
    }),
  },
  'peek/:id': {
    GET: defineEventHandler(event => peekAt(getDb(), Number(getRouterParam(event, 'id')))),
  },
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  if (/^\/api\/links(?:\/|$)/.test(path)) return dispatchSubRoute(event, routes, path.slice(10))
})
