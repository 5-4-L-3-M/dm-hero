import { getDb } from '../../../utils/db'
import { requireRow } from '../../../utils/storyBoard'

/** DELETE /api/story/clocks/:id — gone for good (clearing keeps it restorable) */
export default defineEventHandler((event) => {
  const db = getDb()
  const row = requireRow(db, 'story_clocks', getRouterParam(event, 'id'))
  db.prepare('DELETE FROM story_clocks WHERE id = ?').run(row.id)
  return { ok: true }
})
