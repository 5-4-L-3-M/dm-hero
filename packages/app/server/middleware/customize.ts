import { getDb } from '../utils/db'
import { readCustom, saveCustom } from '../utils/customize'

/**
 * The Customize page: weather, times of day, NPC types, conditions, colors, spacing, size.
 * GET   /api/customize → only what differs from the app's own
 * PATCH /api/customize { weather?: [...] | null, ..., spacing?, zoom? }   null = back to the app's own
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
export default defineEventHandler(async (event) => {
  if (event.path.split('?')[0] !== '/api/customize') return
  if (event.method === 'PATCH') return saveCustom(getDb(), await readBody<Record<string, unknown>>(event) ?? {})
  return readCustom(getDb())
})
