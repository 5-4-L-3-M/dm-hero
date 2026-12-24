import type Database from 'better-sqlite3'
import { beforeEach, describe, expect, it } from 'vitest'
import { mapCardWidth, type DashboardCard } from '../../types/dashboard'
import { peopleAt } from '../../server/utils/peopleAt'
import { getTestDb } from '../utils/test-db'

let db: Database.Database
let campaign: number
const add = (type: string, name: string, extra: { parent?: number, at?: number, status?: string } = {}) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, parent_entity_id, location_id, metadata) VALUES ((SELECT id FROM entity_types WHERE name = ?), ?, ?, ?, ?, ?)')
  .run(type, campaign, name, extra.parent ?? null, extra.at ?? null, JSON.stringify({ status: extra.status ?? 'alive' })).lastInsertRowid)
const role = (npc: number, place: number, name: string) => db.prepare('INSERT INTO roster_roles (campaign_id, location_id, npc_id, role) VALUES (?, ?, ?, ?)').run(campaign, place, npc, name)
const link = (a: number, b: number) => db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type) VALUES (?, ?, ?)').run(a, b, 'lives in')

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Test').lastInsertRowid)
})

describe('people at a place', () => {
  it('tells who is here from who only belongs, with their positions', () => {
    const town = add('Location', 'Town')
    const inn = add('Location', 'Inn', { parent: town })
    const cook = add('NPC', 'Cook', { at: inn })
    const owner = add('NPC', 'Owner')
    const away = add('NPC', 'Away', { at: town })
    const ghost = add('NPC', 'Ghost', { status: 'dead', at: inn })
    add('NPC', 'Stranger')
    role(owner, inn, 'Innkeeper')
    role(ghost, inn, 'Founder')
    role(owner, town, 'Mayor')
    link(away, inn)

    const at = peopleAt(db, inn)
    expect(at.here.map(p => [p.name, p.roles])).toEqual([['Owner', ['Innkeeper']], ['Cook', []]])
    expect(at.tied.map(p => [p.name, p.roles])).toEqual([['Away', []], ['Ghost', ['Founder']]])
    // The town counts the people in its houses
    expect(peopleAt(db, town).here.map(p => [p.name, p.roles])).toEqual([['Owner', ['Mayor']], ['Away', []], ['Cook', []]])
    expect(cook).toBeGreaterThan(0)
  })
})

describe('the map card', () => {
  const card = (i: string, x: number, y: number, w: number, h: number): DashboardCard => ({ i, type: 'map', x, y, w, h })
  it('takes the shape of its map and stops at the next card', () => {
    const map = card('map', 0, 0, 48, 50)
    // 50 rows are 600 px, 550 of them map; the board has 30 px columns
    expect(mapCardWidth(map, [map], 1, 1440)).toBe(19)
    const small = { ...map, w: 12 }
    expect(mapCardWidth(small, [small, card('b', 20, 10, 10, 5), card('c', 14, 60, 10, 5)], 2, 1440)).toBe(20)
    expect(mapCardWidth(map, [map], 9, 1440)).toBe(48)
  })
})
