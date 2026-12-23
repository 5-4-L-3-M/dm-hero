import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { getInventoryEntries, giveItem } from '../../server/utils/inventory'
import { getPartyStatus } from '../../server/utils/partyStatus'
import { shortRestBack } from '../../types/class-resources'
import { DEFAULT_DENOMINATIONS, purseAfter } from '../../types/coins'
import { CONDITIONS, conditionRank } from '../../types/combat-conditions'
import { carryThresholds, loadWarning } from '../../types/inventory'
import { itemKind } from '../../types/item-kinds'
import { CONDITION_PATHS } from '../../server/utils/conditionPaths'

describe('what kind of thing an item is', () => {
  it('uses the item\'s own type first, then the name', () => {
    expect(itemKind('weapon', 'Fine Clothes')).toBe('weapon')
    expect(itemKind('mundane', 'Hempen Rope')).toBe('other') // picked by hand: stays
    expect(itemKind('wondrous', 'Cloak of Many Fashions')).toBe('clothes')
    const by = (name: string) => itemKind(null, name)
    expect(['Flintlock', 'Longsword', 'Crossbow bolts (20)'].map(by)).toEqual(['weapon', 'weapon', 'weapon'])
    expect(['Studded Leather', 'Shield'].map(by)).toEqual(['armor', 'armor'])
    expect(['Purple Corset Gown', 'Leather Boots', 'Low-Fields Linen Outfit'].map(by)).toEqual(['clothes', 'clothes', 'clothes'])
    expect(['Potion of Healing', 'Crystalline Wine'].map(by)).toEqual(['potion', 'potion'])
    expect(['Hempen Rope (50 feet)', 'Telescope', 'Spore Sample Pouch'].map(by)).toEqual(['tool', 'tool', 'tool'])
    expect(['Skadovsk Necklace', 'Skadovsk Nuggets (7)'].map(by)).toEqual(['treasure', 'treasure'])
    expect(['Wooden Bowl', 'Ancient Tome'].map(by)).toEqual(['other', 'other'])
  })
})

describe('typing on a coin', () => {
  const purse = { PP: 1, GP: 5, SP: 0, CP: 0 }
  const after = (code: string, text: string) => purseAfter(purse, code, text, DEFAULT_DENOMINATIONS)
  it('adds, spends and sets', () => {
    expect(after('GP', '+10')).toMatchObject({ GP: 15 })
    expect(after('GP', '-3')).toMatchObject({ GP: 2, PP: 1 })
    expect(after('SP', '12')).toMatchObject({ SP: 12, GP: 5 })
  })
  it('breaks a bigger coin when there aren\'t enough, and says no when it can\'t', () => {
    expect(after('GP', '-7')).toMatchObject({ PP: 0, GP: 8 })
    expect(after('GP', '-16')).toBeNull()
    expect(after('GP', 'lots')).toBeNull()
  })
})

describe('weight, rest and conditions', () => {
  it('warns close to the first line and past every line', () => {
    const t = carryThresholds(10)
    expect([44, 45, 50, 51, 101, 151].map(w => loadWarning(w, t))).toEqual([null, 'near', 'near', 'encumbered', 'heavy', 'over'])
    expect(loadWarning(500, null)).toBeNull()
  })
  it('knows what a short rest gives back', () => {
    expect(shortRestBack('Pact slots (level 1)', { max: 2, used: 2 })).toBe(2)
    expect(shortRestBack('Wild Shape', { max: 2, used: 2 })).toBe(1)
    expect(shortRestBack('Lucky', { max: 3, used: 3 })).toBe(0)
  })
  it('ranks every condition and has a picture of each for OBS', () => {
    for (const c of CONDITIONS) {
      expect(conditionRank(c.key)).toBeLessThan(99)
      expect(CONDITION_PATHS[c.key]).toBeTruthy()
    }
    expect(conditionRank('unconscious')).toBeLessThan(conditionRank('prone'))
  })
})

describe('giving an item to someone', () => {
  let db: Database.Database
  let henry: number
  let lyra: number
  let wine: number
  const bag = (id: number) => getInventoryEntries(db, id).map(i => [i.name, i.quantity])
  beforeEach(() => {
    db = getTestDb()
    const campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Bag').lastInsertRowid)
    const add = (type: string, name: string, meta: object = {}) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES ((SELECT id FROM entity_types WHERE name = ?), ?, ?, ?)')
      .run(type, campaign, name, JSON.stringify(meta)).lastInsertRowid)
    henry = add('Player', 'Henry')
    lyra = add('Player', 'Lyra')
    const item = add('Item', 'Crystalline Wine', { weight: 1 })
    wine = Number(db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type, notes) VALUES (?, ?, ?, ?)').run(henry, item, 'bought', JSON.stringify({ quantity: 3 })).lastInsertRowid)
    expect(getPartyStatus(db, campaign).find(p => p.id === henry)!.load).toEqual({ carried: 3, capacity: null, warning: null })
  })

  it('gives a few, then the rest, onto one stack', () => {
    expect(giveItem(db, henry, wine, lyra, 1)).toBe(true)
    expect([bag(henry), bag(lyra)]).toEqual([[['Crystalline Wine', 2]], [['Crystalline Wine', 1]]])
    expect(giveItem(db, henry, wine, lyra)).toBe(true)
    expect([bag(henry), bag(lyra)]).toEqual([[], [['Crystalline Wine', 3]]])
    expect(giveItem(db, henry, wine, lyra)).toBe(false)
  })
})
