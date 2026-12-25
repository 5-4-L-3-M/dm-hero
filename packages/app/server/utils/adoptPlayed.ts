import type Database from 'better-sqlite3'

/**
 * Scenes ticked off at the table before the session was written down belong to it
 * once it is. Only for the newest session, and only scenes played since the one before.
 */
export function adoptPlayedScenes(db: Database.Database, campaignId: number, sessionId: number): number {
  const me = db.prepare('SELECT session_number FROM sessions WHERE id = ?').get(sessionId) as { session_number: number | null } | undefined
  if (!me?.session_number) return 0
  const before = db.prepare(`
    SELECT session_number, created_at FROM sessions
    WHERE campaign_id = ? AND id != ? AND deleted_at IS NULL AND session_number IS NOT NULL
    ORDER BY session_number DESC LIMIT 1
  `).get(campaignId, sessionId) as { session_number: number, created_at: string } | undefined
  if (!before || before.session_number >= me.session_number) return 0
  return db.prepare(`
    UPDATE story_beats SET played_session_id = ?
    WHERE campaign_id = ? AND status = 'played' AND played_session_id IS NULL AND archived_at IS NULL AND updated_at > ?
  `).run(sessionId, campaignId, before.created_at).changes
}
