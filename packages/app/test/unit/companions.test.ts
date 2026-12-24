import type Database from 'better-sqlite3'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { addCompanion, changeCompanion, getCompanions, removeCompanion } from '../../server/utils/companions'
import { getPartyStatus } from '../../server/utils/partyStatus'
import { getTestDb } from '../utils/test-db'

let db: Database.Database
vi.mock('../../server/utils/db', async importOriginal => ({ ...await importOriginal<typeof import('../../server/utils/db')>(), getDb: () => db }))

beforeAll(() => {
  const g = globalThis as Record<string, unknown>
  g.defineEventHandler = (handler: unknown) => handler
  g.getQuery = (e: { query: unknown }) => e.query
  g.setResponseHeader = () => {}
  g.createError = (o: { message: string }) => Object.assign(new Error(o.message), o)
})

let campaign: number
let druid: number
let wolf: number
const add = (type: string, name: string, image: string | null = null, c = campaign) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, image_url) VALUES ((SELECT id FROM entity_types WHERE name = ?), ?, ?, ?)').run(type, c, name, image).lastInsertRowid)
const names = () => getCompanions(db, campaign).map(c => c.name)

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Test').lastInsertRowid)
  druid = add('Player', 'Druid')
  wolf = add('NPC', 'Grey Wolf', 'wolf.png')
})

describe('companions', () => {
  it('follow their page until changed here', () => {
    const c = addCompanion(db, { player_id: druid, entity_id: wolf })
    expect(c).toMatchObject({ name: 'Grey Wolf', image_url: 'wolf.png', out: true })
    expect(changeCompanion(db, c.id, { name: 'Fang', image: 'fang.webp' })).toMatchObject({ name: 'Fang', image_url: 'fang.webp' })
    expect(changeCompanion(db, c.id, { name: null, image: null })).toMatchObject({ name: 'Grey Wolf', image_url: 'wolf.png' })
  })

  it('adding the same one again brings them back out', () => {
    const c = addCompanion(db, { player_id: druid, entity_id: wolf })
    changeCompanion(db, c.id, { out: false })
    expect(addCompanion(db, { player_id: druid, entity_id: wolf })).toMatchObject({ id: c.id, out: true })
    expect(getCompanions(db, campaign)).toHaveLength(1)
  })

  it('can be moved and taken off, and the NPC stays', () => {
    const a = addCompanion(db, { player_id: druid, entity_id: wolf })
    const b = addCompanion(db, { player_id: druid, name: 'Owl' })
    changeCompanion(db, b.id, { by: -1 })
    expect(names()).toEqual(['Owl', 'Grey Wolf'])
    changeCompanion(db, b.id, { by: -1 })
    expect(names()).toEqual(['Owl', 'Grey Wolf'])
    removeCompanion(db, a.id)
    expect(names()).toEqual(['Owl'])
    expect(db.prepare('SELECT deleted_at FROM entities WHERE id = ?').get(wolf)).toEqual({ deleted_at: null })
  })

  it('refuses nothing, strangers and non-players', () => {
    const other = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Other').lastInsertRowid)
    expect(() => addCompanion(db, { player_id: druid })).toThrow('needs')
    expect(() => addCompanion(db, { player_id: druid, entity_id: add('NPC', 'Far away', null, other) })).toThrow('campaign')
    expect(() => addCompanion(db, { player_id: wolf, name: 'Pup' })).toThrow('Player')
    expect(() => addCompanion(db, { player_id: druid, image: '../secret.png' })).toThrow('needs')
  })

  it('a deleted NPC is gone from the bar', () => {
    addCompanion(db, { player_id: druid, entity_id: wolf })
    db.prepare('UPDATE entities SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(wolf)
    expect(getPartyStatus(db, campaign)[0]!.companions).toEqual([])
  })

  it('the stream gets pictures of those who are out, and no names', async () => {
    addCompanion(db, { player_id: druid, entity_id: wolf })
    addCompanion(db, { player_id: druid, name: 'Secret Owl', out: false })
    const handler = (await import('../../server/middleware/display')).default as unknown as (e: unknown) => { party: { companions: unknown }[] }
    const strip = handler({ path: '/display/party.json', query: { campaign } })
    expect(strip.party[0]!.companions).toEqual(['/uploads/wolf.png'])
    expect(JSON.stringify(strip)).not.toMatch(/Wolf|Owl/)
  })
})
