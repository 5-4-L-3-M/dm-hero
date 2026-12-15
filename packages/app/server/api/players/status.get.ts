import { getDb } from '../../utils/db'
import { getPartyStatus } from '../../utils/partyStatus'

/** GET /api/players/status?campaignId=1 — every PC's HP and conditions between fights */
export default defineEventHandler((event) => {
  const campaignId = Number(getQuery(event).campaignId)
  if (!Number.isInteger(campaignId) || campaignId <= 0) {
    throw createError({ statusCode: 400, message: 'campaignId is required' })
  }
  return getPartyStatus(getDb(), campaignId)
})
