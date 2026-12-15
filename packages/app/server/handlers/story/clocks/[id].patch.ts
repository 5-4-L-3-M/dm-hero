import { getDb } from '../../../utils/db'
import { beatInCampaign, loadClocks, requireRow } from '../../../utils/storyBoard'
import { clampClock } from '../../../../types/story'

/**
 * PATCH /api/story/clocks/:id — only the fields sent change.
 * { label?, note?, clock_size?, clock_filled?, tick? (+/- segments), beat_id? (null unlinks), cleared?, sort_order? }
 */
export default defineEventHandler(async (event) => {
  const db = getDb()
  const row = requireRow(db, 'story_clocks', getRouterParam(event, 'id'))
  const body = await readBody<Record<string, unknown>>(event) ?? {}
  const c = loadClocks(db, row.campaign_id, row.id)[0]!
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k)
  const size = has('clock_size') ? body.clock_size : c.clock_size
  let filled = has('clock_filled') ? Number(body.clock_filled) : c.clock_filled
  if (has('tick')) filled += Math.round(Number(body.tick) || 0)
  const clock = clampClock(filled, size)
  const cleared = has('cleared') ? !!body.cleared : c.cleared
  db.prepare(`
    UPDATE story_clocks SET label = ?, note = ?, clock_size = ?, clock_filled = ?, beat_id = ?, sort_order = ?,
      cleared_at = CASE WHEN ? THEN COALESCE(cleared_at, CURRENT_TIMESTAMP) ELSE NULL END,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    has('label') ? String(body.label ?? '').trim() || c.label : c.label,
    has('note') ? (typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null) : c.note,
    clock.size,
    clock.filled,
    has('beat_id') ? beatInCampaign(db, row.campaign_id, body.beat_id) : c.beat_id,
    has('sort_order') ? Number(body.sort_order) || 0 : c.sort_order,
    cleared ? 1 : 0,
    row.id,
  )
  return loadClocks(db, row.campaign_id, row.id)[0]
})
