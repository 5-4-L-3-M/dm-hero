import { getDb } from '../../utils/db'
import { listEncounters } from '../../utils/encounterList'

export default defineEventHandler((event) => {
  const campaignId = Number(getQuery(event).campaignId)
  if (!campaignId) {
    throw createError({ statusCode: 400, message: 'Campaign ID is required' })
  }
  return listEncounters(getDb(), campaignId)
})
