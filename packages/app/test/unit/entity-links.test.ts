import { beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { linksOf, peekAt } from '../../server/utils/entityLinks'
import { getWhereabouts } from '../../server/utils/tonight'
import { TAGLINE_MAX, tagline } from '../../types/entity-peek'

let db: Database.Database
let campaign: number
function add(type: string, name: string, extra: { parent?: number, at?: number, metadata?: unknown } = {}) {
  const typeId = (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(type) as { id: number }).id
  return Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, parent_entity_id, location_id, metadata) VALUES (?, ?, ?, ?, ?, ?)')
    .run(typeId, campaign, name, extra.parent ?? null, extra.at ?? null, extra.metadata ? JSON.stringify(extra.metadata) : null).lastInsertRowid)
}
const tie = (from: number, to: number, how = 'knows') => db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type) VALUES (?, ?, ?)').run(from, to, how)

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Test').lastInsertRowid)
})

describe('what an entry is tied to', () => {
  it('counts a link from either side, and the place somebody is at', () => {
    const inn = add('Location', 'The Lantern')
    const guild = add('Faction', 'Rope Guild')
    const hero = add('Player', 'Ada')
    const smith = add('NPC', 'Bram', { at: inn })
    tie(guild, smith)
    tie(smith, hero)
    const links = linksOf(db, campaign)
    expect(links[smith]).toEqual({ places: [inn], players: [hero], factions: [guild] })
    expect(links[hero]).toBeUndefined()
  })

  it('keeps a player\'s own contact details out of the preview', () => {
    const hero = add('Player', 'Ada', { metadata: { race: 'elf', email: 'a@example.com', phone: '1', discord: 'x', player_name: 'P', notes: 'n' } })
    expect(peekAt(db, hero).metadata).toEqual({ race: 'elf' })
  })

  it('leaves a hidden quest giver out', () => {
    const giver = add('NPC', 'Bram')
    expect(peekAt(db, add('Quest', 'Open', { metadata: { giver_ids: [giver] } })).givers).toEqual([{ id: giver, name: 'Bram' }])
    expect(peekAt(db, add('Quest', 'Hidden', { metadata: { giver_ids: [giver], giver_hidden: true } })).givers).toEqual([])
  })
})

describe('where people are', () => {
  it('takes their set place, else the one place they are tied to, however it is nested', () => {
    const town = add('Location', 'Town')
    const inn = add('Location', 'The Lantern', { parent: town })
    const mill = add('Location', 'Mill')
    const set = add('NPC', 'Set', { at: mill })
    const nested = add('NPC', 'Nested')
    tie(nested, town)
    tie(nested, inn)
    const torn = add('NPC', 'Torn')
    tie(torn, inn)
    tie(torn, mill)
    tie(set, inn)
    expect(getWhereabouts(db, campaign)).toEqual({ [set]: mill, [nested]: inn })
  })
})

describe('the short description', () => {
  it('is the first real sentence, past headings and labels', () => {
    expect(tagline('# Look\nNOTES\nLooks:\nA tired baker.\nMore.', [])).toBe('A tired baker.')
  })
  it('is never cut: a long line gives its first sentence, or nothing', () => {
    const long = 'word '.repeat(60)
    expect(tagline(`Runs the ferry at night. ${long[0]!.toUpperCase()}${long}`, [])).toBe('Runs the ferry at night.')
    expect(long.length).toBeGreaterThan(TAGLINE_MAX)
    expect(tagline(long, [])).toBe('')
    expect(tagline(null, [])).toBe('')
  })
})
