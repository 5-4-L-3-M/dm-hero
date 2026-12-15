import { getDb } from '../../../utils/db'
import { beatInCampaign, loadClocks, nextSortOrder, requireCampaign } from '../../../utils/storyBoard'
import { clampClock } from '../../../../types/story'

/** POST /api/story/clocks { campaignId, label, clock_size?, clock_filled?, beat_id?, note? } — a clock with no faction */
export default defineEventHandler(async (event) => {
  const db = getDb()
  const body = await readBody<Record<string, unknown>>(event)
  const campaignId = requireCampaign(db, body?.campaignId)
  const label = String(body.label ?? '').trim()
  if (!label) throw createError({ statusCode: 400, message: 'Label is required' })
  const clock = clampClock(body.clock_filled, body.clock_size)
  const order = nextSortOrder(db, 'SELECT MAX(sort_order) AS m FROM story_clocks WHERE campaign_id = ?', campaignId)
  const r = db.prepare(`
    INSERT INTO story_clocks (campaign_id, label, note, clock_size, clock_filled, beat_id, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(campaignId, label, typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null, clock.size, clock.filled, beatInCampaign(db, campaignId, body.beat_id), order)
  return loadClocks(db, campaignId, Number(r.lastInsertRowid))[0]
})
