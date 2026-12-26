import { getDb } from '../../../utils/db'
import { clusterInCampaign, entityInCampaign, loadBeat, nextSortOrder, requireRow, setBeatEntities } from '../../../utils/storyBoard'
import { BEAT_KINDS, BEAT_STATUSES, RUN_GROUPS, oneOf } from '../../../../types/story'
import { setMet } from '../../../utils/reputation'

/**
 * PATCH /api/story/beats/:id — only the fields sent change.
 * in_tray: true/false adds to / removes from the next-session tray.
 * skipped: true greys a tray beat out for now; it keeps its place and its status.
 * run_group: main / maybe / place on the run sheet, null = worked out from the title. run_if: the "if" of a maybe.
 * loose: true = it already happened and still needs an answer, false = an idea (only for beats without a cluster).
 * played_session_id: logs the beat as played in that session (status → played, leaves the tray).
 */
export default defineEventHandler(async (event) => {
  const db = getDb()
  const row = requireRow(db, 'story_beats', getRouterParam(event, 'id'))
  const body = await readBody<Record<string, unknown>>(event) ?? {}
  const b = loadBeat(db, row.id)!
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k)
  const campaignId = row.campaign_id

  let clusterId = b.cluster_id
  let sortOrder = b.sort_order
  if (has('cluster_id')) {
    clusterId = body.cluster_id === null ? null : clusterInCampaign(db, campaignId, body.cluster_id) ?? b.cluster_id
    if (clusterId !== b.cluster_id) {
      sortOrder = nextSortOrder(db, `SELECT MAX(sort_order) AS m FROM story_beats WHERE campaign_id = ? AND cluster_id ${clusterId ? '= ?' : 'IS NULL'}`, ...(clusterId ? [campaignId, clusterId] : [campaignId]))
    }
  }
  if (has('sort_order')) sortOrder = Number(body.sort_order) || 0

  let status = has('status') ? oneOf(BEAT_STATUSES, body.status, b.status) : b.status
  let tray = b.tray_order
  if (has('in_tray')) {
    if (!body.in_tray) tray = null
    else if (tray === null) tray = nextSortOrder(db, 'SELECT MAX(tray_order) AS m FROM story_beats WHERE campaign_id = ?', campaignId)
  }
  let played = b.played_session_id
  if (has('played_session_id')) {
    const sid = Number(body.played_session_id)
    played = body.played_session_id && db.prepare('SELECT 1 FROM sessions WHERE id = ? AND campaign_id = ?').get(sid, campaignId) ? sid : null
  }
  if (played && played !== b.played_session_id) {
    // Newly logged to a session → it happened, and it leaves the next-session tray
    status = 'played'
    tray = null
  }
  else if (status !== 'played') {
    // Set back to idea / ready / cut → no longer counts as played in a session
    played = null
  }

  // Skipped only means something while it's on the session list and not played yet
  const skipped = tray !== null && status !== 'played' && (has('skipped') ? !!body.skipped : !!b.skipped) ? 1 : 0

  db.transaction(() => {
    db.prepare(`
      UPDATE story_beats SET cluster_id = ?, title = ?, body = ?, kind = ?, status = ?, location_id = ?, sort_order = ?,
        tray_order = ?, played_session_id = ?, skipped = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      clusterId,
      has('title') ? String(body.title ?? '').trim() || b.title : b.title,
      has('body') ? (typeof body.body === 'string' && body.body.trim() ? body.body : null) : b.body,
      has('kind') ? oneOf(BEAT_KINDS, body.kind, b.kind) : b.kind,
      status,
      has('location_id') ? entityInCampaign(db, campaignId, body.location_id, 'Location') : b.location_id,
      sortOrder,
      tray,
      played,
      skipped,
      row.id,
    )
    if (has('entity_ids')) setBeatEntities(db, campaignId, row.id, body.entity_ids)
    if (has('trigger_location_id')) db.prepare('UPDATE story_beats SET trigger_location_id = ? WHERE id = ?').run(entityInCampaign(db, campaignId, body.trigger_location_id, 'Location'), row.id)
    if (has('trigger_npc_id')) db.prepare('UPDATE story_beats SET trigger_npc_id = ? WHERE id = ?').run(entityInCampaign(db, campaignId, body.trigger_npc_id), row.id)
    if (has('loose')) db.prepare('UPDATE story_beats SET loose = ? WHERE id = ?').run(body.loose ? 1 : 0, row.id)
    if (has('run_group')) db.prepare('UPDATE story_beats SET run_group = ? WHERE id = ?').run(RUN_GROUPS.find(g => g === body.run_group) ?? null, row.id)
    if (has('run_if')) db.prepare('UPDATE story_beats SET run_if = ? WHERE id = ?').run(typeof body.run_if === 'string' && body.run_if.trim() ? body.run_if.trim() : null, row.id)
    if (has('trigger_note')) db.prepare('UPDATE story_beats SET trigger_note = ? WHERE id = ?').run(typeof body.trigger_note === 'string' && body.trigger_note.trim() ? body.trigger_note.trim() : null, row.id)
    // Something in the cluster happened: its heat drift starts over, and a rumor quest on it becomes active
    if (status === 'played' && b.status !== 'played' && clusterId) {
      db.prepare('UPDATE story_clusters SET idle_sessions = 0 WHERE id = ?').run(clusterId)
      const q = db.prepare('SELECT e.id, e.metadata FROM story_clusters c JOIN entities e ON e.id = c.quest_id AND e.deleted_at IS NULL WHERE c.id = ?').get(clusterId) as { id: number, metadata: string | null } | undefined
      if (q) {
        let m: Record<string, unknown> = {}
        try {
          m = q.metadata ? JSON.parse(q.metadata) ?? {} : {}
        }
        catch {
          m = {}
        }
        if (!m.status || m.status === 'rumor') db.prepare('UPDATE entities SET metadata = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(JSON.stringify({ ...m, status: 'active' }), q.id)
      }
    }
    // Archive / restore (archived beats leave the next-session tray)
    if (has('archived')) {
      db.prepare(`UPDATE story_beats SET archived_at = ${body.archived ? 'CURRENT_TIMESTAMP' : 'NULL'}${body.archived ? ', tray_order = NULL' : ''} WHERE id = ?`).run(row.id)
    }
    // Just played → the NPCs in it have now met the party
    if (status === 'played' && b.status !== 'played') {
      const npcs = db.prepare(`
        SELECT be.entity_id FROM story_beat_entities be JOIN entities e ON e.id = be.entity_id
        JOIN entity_types et ON et.id = e.type_id AND et.name = 'NPC' WHERE be.beat_id = ?
      `).all(row.id) as { entity_id: number }[]
      for (const n of npcs) setMet(db, campaignId, n.entity_id, true, played)
    }
  })()
  return loadBeat(db, row.id)
})
