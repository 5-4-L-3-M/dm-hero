import type Database from 'better-sqlite3'
import { dispatchSubRoute, type SubRoutes } from '../../utils/subRouter'
import { getDb } from '../../utils/db'
import { dmReferenceRoutes } from '../../utils/dmReferenceRoutes'
import { requireCampaign } from '../../utils/storyBoard'
import { DEFAULT_LAYOUTS, cleanLayout, cleanTabs, isBoardKey, readLayout } from '../../../types/dashboard'

/**
 * Dashboards: GET  /api/dashboard?campaignId&board        → cards (defaults if never saved)
 *             PUT  /api/dashboard  { campaignId, board, layout }
 *             DELETE /api/dashboard?campaignId&board     → back to the default
 *             GET  /api/dashboard/tabs?campaignId         → the DM's dashboard tabs, in order
 *             PUT  /api/dashboard/tabs { campaignId, tabs }
 * Positions are on a 48-column grid with 12px rows.
 */
const boardOf = (v: unknown): string => (isBoardKey(v) ? v : 'table')
/** The tab list sits in the same table, under a key no board can have */
const TABS_KEY = '_tabs'

function read(db: Database.Database, campaignId: number, board: string): unknown {
  const row = db.prepare('SELECT layout FROM dashboard_layouts WHERE campaign_id = ? AND board = ?').get(campaignId, board) as { layout: string } | undefined
  if (!row) return undefined
  try {
    return JSON.parse(row.layout)
  }
  catch {
    return undefined
  }
}
function write(db: Database.Database, campaignId: number, board: string, value: unknown) {
  db.prepare(`
    INSERT INTO dashboard_layouts (campaign_id, board, layout) VALUES (?, ?, ?)
    ON CONFLICT(campaign_id, board) DO UPDATE SET layout = excluded.layout, updated_at = CURRENT_TIMESTAMP
  `).run(campaignId, board, JSON.stringify(value))
}

export const dashboardRoutes: SubRoutes = {
  ...dmReferenceRoutes,
  '': {
    GET: defineEventHandler((event) => {
      const db = getDb()
      const q = getQuery(event)
      const campaignId = requireCampaign(db, q.campaignId)
      const board = boardOf(q.board)
      const saved = read(db, campaignId, board)
      return saved === undefined ? DEFAULT_LAYOUTS[board] ?? [] : readLayout(saved)
    }),
    PUT: defineEventHandler(async (event) => {
      const db = getDb()
      const body = await readBody<{ campaignId: number, board: string, layout: unknown }>(event)
      const campaignId = requireCampaign(db, body?.campaignId)
      const cards = cleanLayout(body.layout)
      write(db, campaignId, boardOf(body.board), { v: 2, cards })
      return cards
    }),
    DELETE: defineEventHandler((event) => {
      const db = getDb()
      const q = getQuery(event)
      const campaignId = requireCampaign(db, q.campaignId)
      db.prepare('DELETE FROM dashboard_layouts WHERE campaign_id = ? AND board = ?').run(campaignId, boardOf(q.board))
      return DEFAULT_LAYOUTS[boardOf(q.board)] ?? []
    }),
  },
  'tabs': {
    GET: defineEventHandler((event) => {
      const db = getDb()
      return cleanTabs(read(db, requireCampaign(db, getQuery(event).campaignId), TABS_KEY))
    }),
    PUT: defineEventHandler(async (event) => {
      const db = getDb()
      const body = await readBody<{ campaignId: number, tabs: unknown }>(event)
      const campaignId = requireCampaign(db, body?.campaignId)
      if (!Array.isArray(body.tabs)) throw createError({ statusCode: 400, message: 'tabs (array) required' })
      // A removed tab's cards stay saved, so "Undo" brings it back as it was
      const tabs = cleanTabs(body.tabs)
      write(db, campaignId, TABS_KEY, tabs)
      return tabs
    }),
  },
}

export default defineEventHandler(event => dispatchSubRoute(event, dashboardRoutes, getRouterParam(event, 'path') ?? ''))
