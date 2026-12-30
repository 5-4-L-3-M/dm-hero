import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { readSheet, settleArmor } from '../../server/utils/sheet'
import { armorPart } from '../../types/armor'

const part = (name: string, description = '', armor_class: number | null = null, item_type: string | null = 'armor') => armorPart({ name, description, armor_class, item_type })

describe('what a piece of armor does', () => {
  it('reads the number from its text', () => {
    expect(part('Scale Mail', 'Medium Armor. Armor Class: 14 + Dex modifier (max 2). Stealth: disadvantage.')).toEqual({ kind: 'body', ac: 14, dex: 2 })
    expect(part('Plate Armor', 'Heavy Armor. Armor Class: 18. Requires Str 15.')).toEqual({ kind: 'body', ac: 18, dex: 0 })
    expect(part('Leather Armor', 'Light Armor. Armor Class: 11 + Dex modifier.')).toEqual({ kind: 'body', ac: 11, dex: null })
    expect(part('Shield', 'Shield. Armor Class: +2.')).toEqual({ kind: 'shield', ac: 2 })
  })
  it('knows the usual ones by name, and what +1 means', () => {
    expect(part('Studded Leather', '', null, null)).toEqual({ kind: 'body', ac: 12, dex: null })
    expect(part('+1 Breastplate')).toEqual({ kind: 'body', ac: 15, dex: 2 })
    expect(part('Painted Shield', 'Made to be looked at.')).toEqual({ kind: 'shield', ac: 2 })
  })
  it('leaves everything else alone', () => {
    expect(part('Leather Boots', '', null, null)).toBeNull()
    expect(part('Leather Gauntlets')).toBeNull()
    expect(part('Robes', 'Plain cloth.', null, null)).toBeNull()
    expect(part('Odd Ring', 'As a reaction, gain a +2 bonus to AC against one attack.', null, 'ring')).toBeNull()
    expect(part('Warding Cloak', 'You gain a +1 bonus to AC and saving throws while you wear it.', null, 'cloak')).toEqual({ kind: 'extra', ac: 1 })
  })
  it('the DM\'s own number wins', () => {
    expect(part('Beetle Shell', '', 15)).toEqual({ kind: 'body', ac: 15, dex: null })
    expect(part('Scale Mail', 'Armor Class: 14 + Dex modifier (max 2).', 16)).toEqual({ kind: 'body', ac: 16, dex: 2 })
    expect(part('Leather Bracers', '', 1)).toEqual({ kind: 'extra', ac: 1 })
  })
})

describe('AC follows what they wear', () => {
  let db: Database.Database
  let who: number
  let add: (type: string, name: string, meta?: object) => number
  const ac = () => {
    settleArmor(db, who)
    return readSheet(db, who)!.metadata.ac
  }
  const wear = (item: number, equipped: boolean) => {
    db.prepare('DELETE FROM entity_relations WHERE from_entity_id = ? AND to_entity_id = ?').run(who, item)
    db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type, notes) VALUES (?, ?, \'carries\', ?)').run(who, item, JSON.stringify({ quantity: 1, equipped }))
  }
  const scores = (values: object) => db.prepare('UPDATE entity_stats SET values_json = ? WHERE entity_id = ?').run(JSON.stringify(values), who)
  const make = (meta: object, values: object) => {
    who = add('Player', 'Bramble', meta)
    const template = Number(db.prepare('INSERT INTO stat_templates (name) VALUES (\'t\')').run().lastInsertRowid)
    db.prepare('INSERT INTO entity_stats (entity_id, template_id, values_json) VALUES (?, ?, ?)').run(who, template, JSON.stringify(values))
  }
  beforeEach(() => {
    db = getTestDb()
    const campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Armor').lastInsertRowid)
    add = (type, name, meta = {}) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES ((SELECT id FROM entity_types WHERE name = ?), ?, ?, ?)').run(type, campaign, name, JSON.stringify(meta)).lastInsertRowid)
  })

  it('changes nothing until something changes, then keeps any extra in the number', () => {
    make({ ac: 15 }, { dex: 14 })
    const leather = add('Item', 'Leather Armor', { type: 'armor' })
    const shield = add('Item', 'Shield', { type: 'armor' })
    wear(leather, true)
    expect(ac()).toBe(15) // 13 from the armor, 2 from something else
    wear(leather, false)
    expect(ac()).toBe(14)
    wear(shield, true)
    expect(ac()).toBe(16)
    expect(ac()).toBe(16)
    db.prepare('DELETE FROM entity_relations').run()
    wear(leather, true)
    expect(ac()).toBe(15)
  })

  it('moves with Dexterity, unless the new AC was typed already', () => {
    make({ ac: 13 }, { dex: 14 })
    wear(add('Item', 'Leather Armor', { type: 'armor' }), true)
    ac()
    scores({ dex: 16 })
    expect(ac()).toBe(14)
    scores({ dex: 18 })
    db.prepare('UPDATE entities SET metadata = json_set(metadata, \'$.ac\', 15) WHERE id = ?').run(who)
    expect(ac()).toBe(15)
  })

  it('knows a monk\'s own way, and that a shield costs it', () => {
    make({ ac: 15, classes: [{ name: 'Monk', level: 4 }] }, { dex: 16, wis: 14 })
    ac()
    const shield = add('Item', 'Shield', { type: 'armor' })
    wear(shield, true)
    expect(ac()).toBe(15)
    wear(shield, false)
    expect(ac()).toBe(15)
  })

  it('fills an empty AC when armor goes on', () => {
    make({}, { dex: 12 })
    expect(ac()).toBeUndefined()
    wear(add('Item', 'Chain Mail', { type: 'armor' }), true)
    expect(ac()).toBe(16)
  })
})
