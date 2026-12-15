import { getDb } from '../../../utils/db'
import { loadClocks, requireCampaign } from '../../../utils/storyBoard'

/** POST /api/story/clocks/clear { campaignId } — put every live clock away (after a session). Returns all clocks. */
export default defineEventHandler(async (event) => {
  const db = getDb()
  const body = await readBody<Record<string, unknown>>(event)
  const campaignId = requireCampaign(db, body?.campaignId)
  db.prepare('UPDATE story_clocks SET cleared_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE campaign_id = ? AND cleared_at IS NULL').run(campaignId)
  return loadClocks(db, campaignId)
})
