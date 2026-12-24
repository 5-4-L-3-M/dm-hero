import { dispatchSubRoute, type SubRoutes } from '../utils/subRouter'
import { getDb } from '../utils/db'
import { requireCampaign } from '../utils/storyBoard'
import { officialRules, ruleDetail, ruleIndex, saveRuleNote } from '../utils/abilities'
import { RULE_LOOKS, type RuleKind } from '../../types/abilities'

/**
 * What champions can do and what the rules say about it:
 *   GET /api/abilities?campaignId                      → every champion's features and spells (read from their sheets), official names
 *   GET /api/abilities/one?campaignId&name&owner&kind  → all text for one name
 *   PUT /api/abilities/note { campaignId, name, text } → the DM's own wording (empty removes it)
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
const routes: SubRoutes = {
  '': {
    GET: defineEventHandler(async (event) => {
      const db = getDb()
      return ruleIndex(db, requireCampaign(db, getQuery(event).campaignId), await officialRules())
    }),
  },
  'one': {
    GET: defineEventHandler(async (event) => {
      const db = getDb()
      const q = getQuery(event)
      const kind = String(q.kind ?? '')
      return ruleDetail(db, requireCampaign(db, q.campaignId), await officialRules(), {
        name: String(q.name ?? ''),
        owner: Number(q.owner) || undefined,
        kind: kind in RULE_LOOKS ? kind as RuleKind : undefined,
      })
    }),
  },
  'note': {
    PUT: defineEventHandler(async (event) => {
      const db = getDb()
      const body = await readBody<{ campaignId: number, name?: string, text?: string }>(event)
      const campaignId = requireCampaign(db, body?.campaignId)
      saveRuleNote(db, campaignId, String(body.name ?? ''), String(body.text ?? '').slice(0, 20000))
      return ruleDetail(db, campaignId, await officialRules(), { name: String(body.name) })
    }),
  },
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  if (/^\/api\/abilities(?:\/|$)/.test(path)) return dispatchSubRoute(event, routes, path.slice(14))
})
