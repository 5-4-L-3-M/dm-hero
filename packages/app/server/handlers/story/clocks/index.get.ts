import { getDb } from '../../../utils/db'
import { loadClocks, requireCampaign } from '../../../utils/storyBoard'

/** GET /api/story/clocks?campaignId — live clocks first, then cleared ones */
export default defineEventHandler((event) => {
  const db = getDb()
  const campaignId = requireCampaign(db, getQuery(event).campaignId)
  return loadClocks(db, campaignId)
})
