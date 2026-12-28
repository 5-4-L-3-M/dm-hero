import { beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { getInventoryEntries } from '../../server/utils/inventory'
import { listQuestItems, markQuestItem, moveLoot } from '../../server/utils/loot'
import { getPurse, setPurse } from '../../server/utils/shop'
import { DEFAULT_DENOMINATIONS } from '../../types/coins'
import { backwards, splitCoins } from '../../types/loot'

let db: Database.Database
let campaign: number
const make = (type: string, name: string, c = campaign) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name) VALUES ((SELECT id FROM entity_types WHERE name = ?), ?, ?)').run(type, c, name).lastInsertRowid)
const has = (who: number) => Object.fromEntries(getInventoryEntries(db, who).map(i => [i.name, i.quantity]))
const coins = (who: number) => getPurse(db, who, DEFAULT_DENOMINATIONS)

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Loot').lastInsertRowid)
})

describe('looting', () => {
  it('moves things and coins, and undoing it puts them back', () => {
    const [bandit, hero, dagger] = [make('NPC', 'Bandit'), make('Player', 'Mira'), make('Item', 'Dagger')]
    moveLoot(db, [{ from: null, to: bandit, items: [{ item_id: dagger, quantity: 3 }] }])
    setPurse(db, bandit, { GP: 12, SP: 4 })

    const done = moveLoot(db, [{ from: bandit, to: hero, items: [{ item_id: dagger, quantity: 2 }], coins: { GP: 50 } }])
    expect([has(bandit), has(hero)]).toEqual([{ Dagger: 1 }, { Dagger: 2 }])
    expect(coins(hero).GP).toBe(12) // never more than was there
    expect(done[0]!.coins).toEqual({ GP: 12 })

    moveLoot(db, backwards(done))
    expect([has(bandit), has(hero)]).toEqual([{ Dagger: 3 }, {}])
    expect([coins(bandit).GP, coins(hero).GP ?? 0]).toEqual([12, 0])
  })

  it('leaves the others theirs when several share an entry', () => {
    const [guard, hero, spear] = [make('NPC', 'Guard'), make('Player', 'Mira'), make('Item', 'Spear')]
    moveLoot(db, [{ from: null, to: guard, items: [{ item_id: spear, quantity: 1 }], coins: { GP: 5 } }])
    const done = moveLoot(db, [{ from: guard, to: hero, copy: true, items: [{ item_id: spear, quantity: 1 }], coins: { GP: 5 } }])
    expect([has(guard), has(hero), coins(guard).GP, coins(hero).GP]).toEqual([{ Spear: 1 }, { Spear: 1 }, 5, 5])
    moveLoot(db, backwards(done))
    expect([has(guard), has(hero), coins(guard).GP]).toEqual([{ Spear: 1 }, {}, 5])
  })

  it('says no to places, other worlds and nobody, and then changes nothing', () => {
    const [hero, town, ring] = [make('Player', 'Mira'), make('Location', 'Town'), make('Item', 'Ring')]
    const other = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Other').lastInsertRowid)
    const stranger = make('Player', 'Stranger', other)
    const items = [{ item_id: ring, quantity: 1 }]
    const good = { from: null, to: hero, items }
    for (const bad of [{ from: null, to: town, items }, { from: hero, to: stranger, items }, { from: null, to: null, items }]) expect(() => moveLoot(db, [good, bad])).toThrow()
    expect(has(hero)).toEqual({})
  })

  it('splits coins evenly and gives the odd ones away one by one', () => {
    expect(splitCoins({ GP: 14, SP: 1 }, 4)).toEqual([{ GP: 4 }, { GP: 4 }, { GP: 3, SP: 1 }, { GP: 3 }])
    expect(splitCoins({ GP: 3 }, 0)).toEqual([])
  })
})

describe('quest items', () => {
  it('knows its quest and who has it', () => {
    const [hero, key, quest] = [make('Player', 'Mira'), make('Item', 'Iron key'), make('Quest', 'The locked tower')]
    markQuestItem(db, key, true, quest)
    moveLoot(db, [{ from: null, to: hero, items: [{ item_id: key, quantity: 1 }] }])
    expect(listQuestItems(db, campaign)).toMatchObject([{ name: 'Iron key', quest_name: 'The locked tower', holders: [{ name: 'Mira', type: 'Player' }] }])
    markQuestItem(db, key, true, null)
    expect(listQuestItems(db, campaign)[0]).toMatchObject({ quest_id: null })
    markQuestItem(db, key, false, null)
    expect(listQuestItems(db, campaign)).toEqual([])
    expect(() => markQuestItem(db, quest, true, null)).toThrow()
  })
})
