import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { bonusesInText, bonusesOf, cleanBonuses, shiftAttacks } from '../../types/item-bonus'
import { readSheet, settleArmor, settleItems } from '../../server/utils/sheet'
import { getNpcBlock, setNpcBlock } from '../../server/utils/monsters'
import { getPartyStatus, setPartyStatus } from '../../server/utils/partyStatus'

describe('reading an item', () => {
  it.each([
    ['Your Strength score is 19 while you wear these gauntlets. They have no effect if your Strength is already 19 or higher.', [{ key: 'str', n: 19, set: true }]],
    ['You gain a +1 bonus to AC and saving throws while you wear this cloak.', [{ key: 'saves', n: 1 }]],
    ['Your Constitution score increases by 2, to a maximum of 20.', [{ key: 'con', n: 2, max: 20 }]],
    ['While holding this wand, you gain a +2 bonus to spell attack rolls and to the saving throw DCs of your spells.', [{ key: 'spell', n: 2 }]],
    ['+2 to Stealth and Perception checks.', [{ key: 'perception', n: 2 }, { key: 'stealth', n: 2 }]],
    ['You gain a +1 bonus to ability checks and saving throws.', [{ key: 'saves', n: 1 }, { key: 'skills', n: 1 }]],
    ['+1 bonus to Dexterity saving throws', [{ key: 'save_dex', n: 1 }]],
    ['Your walking speed increases by 10 feet.', [{ key: 'speed', n: 10 }]],
    ['Your hit point maximum increases by 5.', [{ key: 'hp', n: 5 }]],
    ['+3 to initiative', [{ key: 'initiative', n: 3 }]],
    ['+1 to attack and damage rolls.', [{ key: 'attack', n: 1 }, { key: 'damage', n: 1 }]],
    ['As a bonus action you gain a +5 bonus to initiative.', []],
    ['+2 bonus to saving throws until the end of your next turn.', []],
    ['Armor Class: 14 + Dex modifier (max 2). Requires a Strength score of 13.', []],
    ['1d6 + 3 slashing damage', []],
  ])('%s', (text, expected) => {
    expect(bonusesInText(text).sort((a, b) => a.key.localeCompare(b.key))).toEqual([...expected].sort((a, b) => a.key.localeCompare(b.key)))
  })
  it('the DM\'s own list wins, a potion adds nothing, a name can say it', () => {
    const item = { name: 'Ring', item_type: 'ring', description: '+1 to saving throws', bonuses: null }
    expect(bonusesOf(item)).toHaveLength(1)
    expect(bonusesOf({ ...item, bonuses: [] })).toEqual([])
    expect(bonusesOf({ ...item, item_type: 'potion' })).toEqual([])
    expect(bonusesOf({ name: 'Longsword +2', item_type: 'weapon', description: '', bonuses: null })).toEqual([{ key: 'attack', n: 2 }, { key: 'damage', n: 2 }])
    expect(cleanBonuses([{ key: 'nope', n: 1 }, { key: 'saves', n: '2', set: true }, { key: 'str', n: 0 }])).toEqual([{ key: 'saves', n: 2 }])
  })
})

let db: Database.Database
let campaign: number
let pc: number
const VALUES = { str: { value: 10, modifier: 0 }, dex: { value: 14, modifier: 2 }, con: { value: 12, modifier: 1 }, wis: { value: 16, modifier: 3 }, save_str: 0, save_dex: 5, save_wis: 6, athletics: 3, stealth: 0, perception: 6, hp: { current: 30, max: 30 }, ac: 12, speed: 30, initiative: 2 }
const settle = () => {
  settleItems(db, pc)
  settleArmor(db, pc)
}
const sheet = () => readSheet(db, pc)!
const give = (name: string, metadata: object, equipped = false) => {
  const id = Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES ((SELECT id FROM entity_types WHERE name = \'Item\'), ?, ?, ?)').run(campaign, name, JSON.stringify(metadata)).lastInsertRowid)
  return Number(db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type, notes) VALUES (?, ?, \'carries\', ?)').run(pc, id, JSON.stringify({ quantity: 1, equipped })).lastInsertRowid)
}
const wear = (relation: number, equipped: boolean) => {
  db.prepare('UPDATE entity_relations SET notes = ? WHERE id = ?').run(JSON.stringify({ quantity: 1, equipped }), relation)
  settle()
}
/** Everything but the bookkeeping */
const plain = () => {
  const { metadata: { item_bonus: _a, ac_armor: _b, ...metadata }, values: { _items: _c, ...values } } = sheet()
  return { metadata, values, actions: getNpcBlock(db, pc)?.actions }
}

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (\'Items\')').run().lastInsertRowid)
  pc = Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES ((SELECT id FROM entity_types WHERE name = \'Player\'), ?, \'Fern\', ?)')
    .run(campaign, JSON.stringify({ hp: 30, ac: 12, speed: '30 ft', initiative: '+2', proficiency: '+3', passive_perception: 16, classes: [{ name: 'Druid', level: 5 }] })).lastInsertRowid)
  const template = Number(db.prepare('INSERT INTO stat_templates (name) VALUES (\'t\')').run().lastInsertRowid)
  db.prepare('INSERT INTO entity_stats (entity_id, template_id, values_json) VALUES (?, ?, ?)').run(pc, template, JSON.stringify(VALUES))
  setNpcBlock(db, pc, { ac: 12, hp: 30, speed: '30 ft', str: 10, dex: 14, con: 12, wis: 16, actions: [
    { name: 'Mace', text: 'Melee, +3 to hit, 1d6 bludgeoning.' },
    { name: 'Dagger', text: '+5 to hit, 1d4 + 2 piercing (or 1d6 + 2 thrown), plus 1d6 poison.' },
    { name: 'Produce Flame', text: '+6 to hit, 2d8 fire.' },
    { name: 'Spells', text: 'Moonbeam, DC 14.' },
    { name: 'Breath Weapon', text: 'DC 14 Dex save, 2d10.' },
  ] })
  settle()
})

describe('on and off', () => {
  it('a fixed score moves saves, skills and attacks, and comes off without a trace', () => {
    const before = plain()
    const gloves = give('Gauntlets', { type: 'gloves', bonuses: [{ key: 'str', n: 19, set: true }] })
    wear(gloves, true)
    expect(sheet().values).toMatchObject({ str: { value: 19, modifier: 4 }, save_str: 4, athletics: 7 })
    expect(getNpcBlock(db, pc)).toMatchObject({ str: 19 })
    expect(plain().actions!.map(a => a.text).slice(0, 2)).toEqual(['Melee, +7 to hit, 1d6 + 4 bludgeoning.', '+7 to hit, 1d4 + 4 piercing (or 1d6 + 4 thrown), plus 1d6 poison.'])
    settle()
    expect(sheet().values.str).toMatchObject({ value: 19 })
    wear(gloves, false)
    expect(plain()).toEqual(before)
  })

  it('every kind of number, two items at once, in any order', () => {
    const before = plain()
    const a = give('Charm', { bonuses: [{ key: 'dex', n: 2 }, { key: 'saves', n: 1 }, { key: 'stealth', n: 2 }, { key: 'speed', n: 10 }, { key: 'initiative', n: 1 }, { key: 'spell', n: 1 }] })
    const b = give('Amulet', { bonuses: [{ key: 'con', n: 19, set: true }, { key: 'perception', n: 5 }, { key: 'hp', n: 5 }, { key: 'proficiency', n: 1 }] })
    wear(a, true)
    expect(sheet().metadata).toMatchObject({ speed: '40 ft', initiative: '+4', ac: 13 })
    expect(sheet().values).toMatchObject({ save_str: 1, save_dex: 7, save_wis: 7, stealth: 5, _spell_bonus: 1, speed: 40, initiative: 4 })
    expect(plain().actions!.map(x => x.text).slice(2)).toEqual(['+7 to hit, 2d8 fire.', 'Moonbeam, DC 15.', 'DC 14 Dex save, 2d10.'])
    wear(b, true)
    // Con 12 to 19 is +3 a level, and 5 more
    expect(sheet().metadata).toMatchObject({ hp: 50, proficiency: '+4', passive_perception: 22 })
    expect(sheet().values).toMatchObject({ perception: 12, save_wis: 8, hp: { max: 50 } })
    wear(a, false)
    wear(b, false)
    expect(plain()).toEqual(before)
  })

  it('what was typed or gained while it was on stays', () => {
    const ring = give('Ring', { bonuses: [{ key: 'saves', n: 1 }, { key: 'hp', n: 10 }] })
    wear(ring, true)
    db.prepare('UPDATE entities SET metadata = json_set(metadata, \'$.hp\', 47) WHERE id = ?').run(pc)
    wear(ring, false)
    expect(sheet().metadata.hp).toBe(37)
    expect(sheet().values.save_wis).toBe(6)
  })

  it('HP at full stays at full, nobody keeps more than their maximum', () => {
    const now = () => getPartyStatus(db, campaign)[0]!
    const ring = give('Ring', { bonuses: [{ key: 'hp', n: 10 }] })
    setPartyStatus(db, pc, { current_hp: 30 })
    wear(ring, true)
    expect([now().current_hp, now().max_hp]).toEqual([40, 40])
    wear(ring, false)
    expect([now().current_hp, now().max_hp]).toEqual([30, 30])
    setPartyStatus(db, pc, { current_hp: 12 })
    wear(ring, true)
    expect([now().current_hp, now().max_hp]).toEqual([12, 40])
  })

  it('the first look changes nothing, taking it off later takes it out', () => {
    db.prepare('UPDATE entities SET metadata = json_remove(metadata, \'$.item_bonus\') WHERE id = ?').run(pc)
    const before = plain()
    const ring = give('Ring', { bonuses: [{ key: 'saves', n: 1 }, { key: 'dex', n: 2 }] }, true)
    settle()
    expect(plain()).toEqual(before)
    wear(ring, false)
    expect(sheet().values).toMatchObject({ save_wis: 5, dex: { value: 12, modifier: 1 }, save_dex: 3 })
  })

  it('a magic weapon only counts for itself', () => {
    const mace = give('Mace +1', { type: 'weapon' })
    wear(mace, true)
    expect(plain().actions!.map(a => a.text).slice(0, 2)).toEqual(['Melee, +4 to hit, 1d6 + 1 bludgeoning.', '+5 to hit, 1d4 + 2 piercing (or 1d6 + 2 thrown), plus 1d6 poison.'])
    wear(mace, false)
    expect(plain().actions![0]!.text).toBe('Melee, +3 to hit, 1d6 bludgeoning.')
  })

  it('a line that has the +1 in its name already counts it', () => {
    expect(shiftAttacks([{ name: 'Mace', text: 'no dice here' }], [{ name: 'Mace', hit: 1, damage: 1, dc: 0 }])[0]!.text).toBe('no dice here')
    setNpcBlock(db, pc, { ...getNpcBlock(db, pc)!, actions: [{ name: 'Mace +1', text: '+4 to hit, 1d6 + 1.' }] })
    wear(give('Mace +1', { type: 'weapon' }), true)
    expect(plain().actions![0]!.text).toBe('+4 to hit, 1d6 + 1.')
  })
})
