import { addCompanion, changeCompanion, getCompanions, removeCompanion } from '../utils/companions'
import { getDb } from '../utils/db'
import { requireCampaign } from '../utils/storyBoard'
import { dispatchSubRoute, type SubRoutes } from '../utils/subRouter'

/**
 * Companions, pets and summons beside the champion they belong to.
 *
 * GET    /api/companions?campaignId=1
 * POST   /api/companions { player_id, entity_id? | name?, image?, out? }  → out (shown) unless out is false
 * PATCH  /api/companions/:id { out?, name?, image?, by?: -1 | 1 }  → name/image null = what their page says
 * DELETE /api/companions/:id  → an NPC keeps their page
 * They also come with each champion in /api/players/status. The stream gets the pictures only, never the names.
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
const id = (event: Parameters<typeof getRouterParam>[0]) => getRouterParam(event, 'id')
const routes: SubRoutes = {
  '': {
    GET: defineEventHandler(event => getCompanions(getDb(), requireCampaign(getDb(), getQuery(event).campaignId))),
    POST: defineEventHandler(async event => addCompanion(getDb(), (await readBody(event)) ?? {})),
  },
  ':id': {
    PATCH: defineEventHandler(async event => changeCompanion(getDb(), id(event), (await readBody(event)) ?? {})),
    DELETE: defineEventHandler(event => removeCompanion(getDb(), id(event))),
  },
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  if (/^\/api\/companions(?:\/|$)/.test(path)) return dispatchSubRoute(event, routes, path.slice(15))
})
