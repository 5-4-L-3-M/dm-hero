import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { BUILT_IN_TABS, DEFAULT_LAYOUTS, besideLocked, cleanLayout, freeSpot, stopAtLocked, type DashboardCard, type DashboardTab } from '../../types/dashboard'

// Customisable dashboards: defaults until saved, saved per board, reset back
let db: Database.Database

vi.mock('../../server/utils/db', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/utils/db')>()
  return { ...original, getDb: () => db }
})

interface FakeEvent { method: string, context: { params: Record<string, string> }, body?: unknown, query?: Record<string, unknown> }

beforeAll(() => {
  const g = globalThis as Record<string, unknown>
  g.defineEventHandler = (handler: unknown) => handler
  g.readBody = async (e: FakeEvent) => e.body
  g.getQuery = (e: FakeEvent) => e.query ?? {}
  g.getRouterParam = (e: FakeEvent, name: string) => e.context.params[name]
  g.createError = (o: { statusCode: number, message: string }) => Object.assign(new Error(o.message), { statusCode: o.statusCode })
})

let campaignId: number
async function dash<T>(method: string, body?: unknown, query?: Record<string, unknown>, path = ''): Promise<T> {
  const handler = (await import('../../server/api/dashboard/[...path]')).default as unknown as (e: FakeEvent) => Promise<T>
  return await handler({ method, context: { params: { path } }, body, query })
}

beforeEach(() => {
  db = getTestDb()
  campaignId = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Aevum').lastInsertRowid)
})

describe('dashboards', () => {
  it('starts on the default, saves each board on its own, and resets', async () => {
    expect(await dash<DashboardCard[]>('GET', undefined, { campaignId, board: 'table' })).toEqual(DEFAULT_LAYOUTS.table)

    const mine: DashboardCard[] = [{ i: 'pad', type: 'scratchpad', x: 0, y: 0, w: 23, h: 17, config: { text: 'Wren owes 5gp' } }]
    await dash('PUT', { campaignId, board: 'table', layout: mine })
    expect(await dash<DashboardCard[]>('GET', undefined, { campaignId, board: 'table' })).toEqual(mine)
    expect(await dash<DashboardCard[]>('GET', undefined, { campaignId, board: 'prep' })).toEqual(DEFAULT_LAYOUTS.prep)

    expect(await dash<DashboardCard[]>('DELETE', undefined, { campaignId, board: 'table' })).toEqual(DEFAULT_LAYOUTS.table)
    expect(await dash<DashboardCard[]>('GET', undefined, { campaignId, board: 'table' })).toEqual(DEFAULT_LAYOUTS.table)
  })

  it('a dashboard from before the fine grid looks the same on it', async () => {
    db.prepare('INSERT INTO dashboard_layouts (campaign_id, board, layout) VALUES (?, ?, ?)').run(campaignId, 'table', JSON.stringify([{ i: 'm', type: 'map', x: 4, y: 6, w: 8, h: 7, config: { mapId: 6 } }]))
    const cards = await dash<DashboardCard[]>('GET', undefined, { campaignId, board: 'table' })
    expect(cards).toEqual([{ i: 'm', type: 'map', x: 16, y: 36, w: 32, h: 42, config: { mapId: 6 } }])
    // Saving it once doesn't scale it a second time
    await dash('PUT', { campaignId, board: 'table', layout: cards })
    expect(await dash('GET', undefined, { campaignId, board: 'table' })).toEqual(cards)
  })

  it('keeps the DM\'s own tabs, each with its own cards', async () => {
    const q = { campaignId }
    expect(await dash('GET', undefined, q, 'tabs')).toEqual(BUILT_IN_TABS)
    const ship: DashboardTab = { id: 'tab-ship1', name: 'The ship', icon: 'mdi-ferry', color: '#4f8fe0' }
    expect(await dash('PUT', { campaignId, tabs: [ship, BUILT_IN_TABS[1], ship, { id: '../x' }, null] }, undefined, 'tabs')).toEqual([ship, BUILT_IN_TABS[1]])
    expect(await dash('GET', undefined, q, 'tabs')).toEqual([ship, BUILT_IN_TABS[1]])
    expect(await dash('GET', undefined, { ...q, board: ship.id })).toEqual([])
    await dash('PUT', { campaignId, board: ship.id, layout: [{ i: 'p', type: 'party', x: 0, y: 0, w: 10, h: 10 }] })
    expect(await dash<DashboardCard[]>('GET', undefined, { ...q, board: ship.id })).toHaveLength(1)
    // Never without any tab
    expect(await dash('PUT', { campaignId, tabs: [] }, undefined, 'tabs')).toEqual(BUILT_IN_TABS)
  })

  it('drops unknown cards and keeps sizes on the grid', () => {
    expect(cleanLayout([
      { i: 'a', type: 'party', x: 90, y: -3, w: 90, h: 0 },
      { i: 'a', type: 'party', x: 0, y: 0, w: 4, h: 4 },
      { i: 'b', type: 'nope', x: 0, y: 0, w: 4, h: 4 },
    ])).toEqual([{ i: 'a', type: 'party', x: 47, y: 0, w: 48, h: 3 }])
    expect(cleanLayout('junk')).toEqual([])
  })

  it('turns the old questline card into a run sheet by quest, unless there is one already', () => {
    const at = { x: 4, y: 6, w: 16, h: 30 }
    expect(cleanLayout([{ i: 'q', type: 'sessionQuests', ...at, static: true }])).toEqual([{ i: 'q', type: 'nextSession', ...at, static: true, config: { view: 'byQuest' } }])
    expect(cleanLayout([{ i: 'q', type: 'sessionQuests', ...at }, { i: 'n', type: 'nextSession', ...at }]).map(c => c.i)).toEqual(['n'])
  })

  it('keeps a lock, and only a real one', () => {
    const at = { type: 'party', x: 0, y: 0, w: 8, h: 8 }
    expect(cleanLayout([{ i: 'a', ...at, static: true }, { i: 'b', ...at, static: false }, { i: 'c', ...at, static: 'yes' }]).map(c => c.static)).toEqual([true, undefined, undefined])
  })

  it('finds room for a new card without touching the others', () => {
    const at = (x: number, y: number, w: number, h: number): DashboardCard => ({ i: `${x}-${y}`, type: 'party', x, y, w, h })
    expect(freeSpot([], 16, 30)).toEqual({ x: 0, y: 0 })
    expect(freeSpot([at(0, 0, 16, 30), at(32, 0, 16, 30)], 16, 30)).toEqual({ x: 16, y: 0 })
    // The gap is too low for it
    expect(freeSpot([at(0, 0, 16, 30), at(32, 0, 16, 30), at(16, 10, 16, 30)], 16, 30)).toEqual({ x: 0, y: 30 })
    expect(freeSpot([at(0, 0, 48, 30)], 16, 30)).toEqual({ x: 0, y: 30 })
  })

  it('puts a card let go on a locked one right beside it, and stops a resize at its edge', () => {
    const lock: DashboardCard = { i: 'l', type: 'map', x: 0, y: 0, w: 20, h: 30, static: true }
    const mine: DashboardCard = { i: 'm', type: 'party', x: 17, y: 4, w: 10, h: 20 }
    expect(besideLocked([lock, mine], mine)).toEqual({ x: 20, y: 4 })
    expect(besideLocked([{ ...lock, static: false }, mine], mine)).toBeNull()
    const wide: DashboardCard = { i: 'm', type: 'party', x: 0, y: 30, w: 30, h: 20 }
    const right: DashboardCard = { ...lock, x: 24, y: 30 }
    expect(stopAtLocked([right, wide], wide)).toEqual({ w: 24, h: 20 })
  })
})
