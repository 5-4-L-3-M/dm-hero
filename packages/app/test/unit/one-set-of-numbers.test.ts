import { beforeEach, describe, expect, it } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { matchAllCopies, readSheet, saveBlock, settleSheet, settleStats } from '../../server/utils/sheet'
import { getNpcBlock, setNpcBlock } from '../../server/utils/monsters'
import { loadParticipants } from '../../server/utils/encounterParticipants'
import { changePartyStatus } from '../../server/utils/partyStatus'

let db: Database.Database
let campaign: number
let henry: number

const sheetText = '# Henry\n\n*Human · Pirate (Lvl. 3) · Level 4*\n\n## At a glance\n\n| AC | HP | Speed | Initiative | Proficiency | Passive Perception |\n|:-:|:-:|:-:|:-:|:-:|:-:|\n| 10 | 34 | 30 ft | +1 | +2 | 11 |\n\n## Features\nShipworthy'
const add = (type: string, name: string, metadata: unknown) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES ((SELECT id FROM entity_types WHERE name = ?), ?, ?, ?)').run(type, campaign, name, JSON.stringify(metadata)).lastInsertRowid)
const profile = () => readSheet(db, henry)!.metadata
const values = () => readSheet(db, henry)!.values
const doc = () => (db.prepare('SELECT content FROM entity_documents WHERE entity_id = ?').get(henry) as { content: string }).content
function saveProfile(change: Record<string, unknown>) {
  const before = readSheet(db, henry)
  db.prepare('UPDATE entities SET metadata = ? WHERE id = ?').run(JSON.stringify({ ...before!.metadata, ...change }), henry)
  settleSheet(db, henry, before)
}
function saveStats(change: Record<string, unknown>) {
  const before = readSheet(db, henry)
  db.prepare('UPDATE entity_stats SET values_json = ? WHERE entity_id = ?').run(JSON.stringify({ ...before!.values, ...change }), henry)
  settleStats(db, henry, before)
}

beforeEach(() => {
  db = getTestDb()
  campaign = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Aevum').lastInsertRowid)
  henry = add('Player', 'Henry', { hp: 38, ac: 11, speed: '30 ft', initiative: '+1', proficiency: '+3', passive_perception: 12, patron: 'Umberlee', classes: [{ name: 'Pirate', level: 3 }, { name: 'Warlock', level: 2 }] })
  const template = Number(db.prepare('INSERT INTO stat_templates (name) VALUES (?)').run('5e').lastInsertRowid)
  db.prepare('INSERT INTO entity_stats (entity_id, template_id, values_json) VALUES (?, ?, ?)').run(henry, template, JSON.stringify({ dex: { value: 13, modifier: 1 }, cha: { value: 16, modifier: 3 }, stealth: 4, hp: { current: 34, max: 34 }, ac: 10, speed: 30, initiative: 1 }))
  setNpcBlock(db, henry, { hp: 34, ac: 10, ac_note: 'no armor', speed: '30 ft., swim 30 ft.', dex: 13, cha: 16, senses: 'Devil\'s Sight 120 ft., passive Perception 11', traits: [{ name: 'Spellcasting', text: 'Spell attack +5, save DC 13.' }, { name: 'Undertow', text: 'Str save DC 12.' }] })
  db.prepare('INSERT INTO entity_documents (entity_id, title, content, date) VALUES (?, ?, ?, ?)').run(henry, 'Character Sheet', sheetText, '2026-10-27')
})

describe('one set of numbers per champion', () => {
  it('puts copies that drifted apart right, and leaves everything else as written', () => {
    matchAllCopies(db)
    expect(getNpcBlock(db, henry)).toEqual({ hp: 38, ac: 11, ac_note: 'no armor', speed: '30 ft., swim 30 ft.', dex: 13, cha: 16, senses: 'Devil\'s Sight 120 ft., passive Perception 12', traits: [{ name: 'Spellcasting', text: 'Spell attack +6, save DC 14.' }, { name: 'Undertow', text: 'Str save DC 12.' }] })
    expect(values()).toMatchObject({ hp: { current: 38, max: 38 }, ac: 11 })
    expect(doc()).toContain('| 11 | 38 | 30 ft | +1 | +3 | 12 |')
    expect(doc()).toContain('## Features\nShipworthy')
    const before = JSON.stringify([getNpcBlock(db, henry), values(), profile(), doc()])
    matchAllCopies(db)
    expect(JSON.stringify([getNpcBlock(db, henry), values(), profile(), doc()])).toBe(before)
  })

  it('a change on the profile reaches every copy', () => {
    saveProfile({ hp: 45, ac: 13, speed: '40 ft' })
    expect(getNpcBlock(db, henry)).toMatchObject({ hp: 45, ac: 13, speed: '40 ft., swim 30 ft.' })
    expect(values()).toMatchObject({ hp: { max: 45 }, ac: 13, speed: 40 })
    expect(doc()).toContain('| 13 | 45 | 40 ft |')
  })

  it('a change on the stat block or the stat sheet goes back to the profile', () => {
    matchAllCopies(db)
    saveBlock(db, henry, { ...getNpcBlock(db, henry)!, hp: 50, speed: '35 ft., swim 30 ft.' })
    expect(profile()).toMatchObject({ hp: 50, ac: 11, speed: '35 ft', patron: 'Umberlee' })
    saveStats({ hp: { current: 52, max: 52 }, initiative: 4 })
    expect(profile()).toMatchObject({ hp: 52, ac: 11, initiative: '+4' })
    expect(getNpcBlock(db, henry)!.hp).toBe(52)
  })

  it('a new ability score on the stat block moves the sheet, and the other way round', () => {
    matchAllCopies(db)
    saveBlock(db, henry, { ...getNpcBlock(db, henry)!, dex: 14 })
    expect(values()).toMatchObject({ dex: { value: 14, modifier: 2 }, stealth: 5, initiative: 2 })
    expect(profile().initiative).toBe('+2')
    saveStats({ cha: { value: 18, modifier: 4 } })
    expect(getNpcBlock(db, henry)).toMatchObject({ dex: 14, cha: 18, traits: [{ text: 'Spell attack +7, save DC 15.' }, { text: 'Str save DC 12.' }] })
  })

  it('a first stat block never overwrites the profile, and removing one changes nothing', () => {
    saveBlock(db, henry, null)
    expect(profile().hp).toBe(38)
    saveBlock(db, henry, { hp: 9, ac: 9 })
    expect(profile()).toMatchObject({ hp: 38, ac: 11 })
    expect(getNpcBlock(db, henry)).toMatchObject({ hp: 38, ac: 11 })
  })

  it('leaves NPCs alone', () => {
    const guard = add('NPC', 'Guard', { hp: 5 })
    saveBlock(db, guard, { hp: 22, ac: 16 })
    matchAllCopies(db)
    expect(getNpcBlock(db, guard)).toEqual({ hp: 22, ac: 16 })
    expect(db.prepare('SELECT metadata FROM entities WHERE id = ?').get(guard)).toEqual({ metadata: '{"hp":5}' })
  })

  it('a fight that is only set up shows the HP of today; a running one keeps its own', () => {
    const enc = Number(db.prepare('INSERT INTO encounters (campaign_id, name, status) VALUES (?, ?, \'setup\')').run(campaign, 'The guards').lastInsertRowid)
    db.prepare('INSERT INTO encounter_participants (encounter_id, entity_id, display_name, current_hp, max_hp) VALUES (?, ?, ?, 34, 34)').run(enc, henry, 'Henry')
    expect(loadParticipants(db, enc)[0]).toMatchObject({ current_hp: 38, max_hp: 38 })
    changePartyStatus(db, henry, { current_hp: 20, temp_hp: 3 })
    expect(loadParticipants(db, enc)[0]).toMatchObject({ current_hp: 20, max_hp: 38, temp_hp: 3 })
    db.prepare('UPDATE encounters SET status = \'active\' WHERE id = ?').run(enc)
    expect(loadParticipants(db, enc)[0]).toMatchObject({ current_hp: 34, max_hp: 34 })
  })
})
