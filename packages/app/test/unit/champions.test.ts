import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { addWorldRow, changeWorldRow, getBigWorld } from '../../server/utils/bigWorld'
import { setHold, setPath, setVeil } from '../../server/utils/champions'
import { cleanLink, cleanSteps, cleanWays, loudness, strongest, veilAt } from '../../types/champions'
import { FIRST_NAMES, echoes, echoesOf, freshNames } from '../../types/names'
import { chordLines } from '../../types/songs'

let db: Database.Database
let campaign: number
const insert = (sql: string, ...values: unknown[]) => Number(db.prepare(sql).run(...values).lastInsertRowid)
const entity = (type: string, name: string, camp = campaign) => insert('INSERT INTO entities (type_id, campaign_id, name) VALUES ((SELECT id FROM entity_types WHERE name = ?), ?, ?)', type, camp, name)
beforeEach(() => {
  db = getTestDb()
  campaign = insert('INSERT INTO campaigns (name) VALUES (?)', 'Aevum')
})

describe('champions and gods', () => {
  it('keeps a champion\'s track, and never past its end', () => {
    const lyra = entity('Player', 'Lyra')
    const god = addWorldRow(db, 'gods', { campaignId: campaign, name: 'The Tide', color: 'nope', icon: '<b>' })
    setPath(db, { player_id: lyra, god_id: god, steps: [{ name: 'Lost', loud: 0 }, { name: 'Heard', loud: 1 }, { name: 'Champion', loud: 9 }], at: 2 })
    setPath(db, { player_id: lyra, covered: true })
    expect(getBigWorld(db, campaign).paths).toEqual([{ player_id: lyra, god_id: god, covered: true, at: 2, steps: [{ id: 1, name: 'Lost', loud: 0 }, { id: 2, name: 'Heard', loud: 1 }, { id: 3, name: 'Champion', loud: 3 }] }])
    expect(setPath(db, { player_id: lyra, steps: [{ name: 'Lost' }] }).at).toBe(1)
    expect(getBigWorld(db, campaign).gods[0]).toMatchObject({ color: '#d19a2a', icon: 'sparkles', domain: '' })
    changeWorldRow(db, 'gods', god, { domain: ' Sea and storms ' })
    expect(getBigWorld(db, campaign).gods[0]!.domain).toBe('Sea and storms')
    db.prepare('DELETE FROM gods').run()
    expect(getBigWorld(db, campaign).paths[0]!.god_id).toBeNull()
    expect(() => setPath(db, { player_id: entity('NPC', 'Wat'), at: 1 })).toThrow()
  })

  it('goals belong to a champion and drop links to other campaigns', () => {
    const lyra = entity('Player', 'Lyra')
    const other = entity('NPC', 'Stranger', insert('INSERT INTO campaigns (name) VALUES (?)', 'Elsewhere'))
    expect(() => addWorldRow(db, 'champion_goals', { campaignId: campaign, title: 'Find the arch' })).toThrow()
    const id = addWorldRow(db, 'champion_goals', { campaignId: campaign, player_id: lyra, title: 'Find the arch', ways: [{ kind: 'dream', text: 'The river runs up', state: 'hinted' }, { kind: 'person', entity_id: other, text: 'x' }, { text: '' }] })
    expect(getBigWorld(db, campaign).goals[0]!.ways).toEqual([{ id: 1, kind: 'dream', text: 'The river runs up', state: 'hinted', entity_id: null, step: null }, { id: 2, kind: 'person', text: 'x', state: 'open', entity_id: null, step: null }])
    changeWorldRow(db, 'champion_goals', id, { done: true })
    expect(getBigWorld(db, campaign).goals[0]).toMatchObject({ done: true, title: 'Find the arch' })
  })

  it('steps keep their number when they move, so clues stay with them', () => {
    const steps = cleanSteps([{ name: 'Sees it' }, { name: 'Follows it' }])
    expect(cleanSteps([...steps].reverse()).map(s => s.id)).toEqual([2, 1])
    expect(cleanSteps([{ id: 2 }, { name: 'New' }, { id: 2 }]).map(s => s.id)).toEqual([2, 3, 4])
    expect(cleanWays([{ text: 'Tracks', step: 2 }, { text: 'A song', step: 'x' }]).map(w => w.step)).toEqual([2, null])
  })

  it('a clue keeps its notes, place and links when the list is sent without them', () => {
    const lyra = entity('Player', 'Lyra')
    const [mill, wat] = [entity('Location', 'Old mill'), entity('NPC', 'Wat')]
    const beat = insert('INSERT INTO story_beats (campaign_id, title) VALUES (?, ?)', campaign, 'At the mill')
    const id = addWorldRow(db, 'champion_goals', { campaignId: campaign, player_id: lyra, title: 'Find the arch', why: 'It took her brother', ways: [{ kind: 'record', text: 'A torn page', notes: '- Water stains', place_id: mill, links: [wat, 9999], beats: [beat, 9999] }] })
    const clue = () => getBigWorld(db, campaign).goals[0]!.ways.find(w => w.text !== 'New')!
    expect(clue()).toEqual({ id: 1, kind: 'record', text: 'A torn page', state: 'open', entity_id: null, step: null, notes: '- Water stains', place_id: mill, links: [wat], beats: [beat] })
    changeWorldRow(db, 'champion_goals', id, { ways: [{ kind: 'sign', text: 'New' }, { kind: 'record', text: 'A torn page', state: 'used' }] })
    expect(clue()).toMatchObject({ state: 'used', notes: '- Water stains', place_id: mill })
    changeWorldRow(db, 'champion_goals', id, { ways: [{ id: 1, text: 'A page', notes: '', place_id: null }] })
    expect(clue()).toEqual({ id: 1, kind: 'record', text: 'A page', state: 'used', entity_id: null, step: null, links: [wat], beats: [beat] })
    setPath(db, { player_id: lyra, steps: [{ name: 'Lost', why: 'She has to want it' }] })
    expect(setPath(db, { player_id: lyra, steps: [{ id: 1, name: 'Lost at sea', loud: 1 }] }).steps).toEqual([{ id: 1, name: 'Lost at sea', loud: 1, why: 'She has to want it' }])
  })

  it('holds keep their secret when only the strength changes, and 0 lets go', () => {
    const wat = entity('NPC', 'Wat')
    const god = addWorldRow(db, 'gods', { campaignId: campaign, name: 'The Tide' })
    setHold(db, { god_id: god, entity_id: wat, strength: 1, secret: true })
    setHold(db, { god_id: god, entity_id: wat, strength: 3 })
    expect(getBigWorld(db, campaign).holds).toEqual([{ god_id: god, entity_id: wat, strength: 3, secret: true }])
    setHold(db, { god_id: god, entity_id: wat, strength: 0 })
    expect(getBigWorld(db, campaign).holds).toEqual([])
    const elsewhere = addWorldRow(db, 'gods', { campaignId: insert('INSERT INTO campaigns (name) VALUES (?)', 'Elsewhere'), name: 'Other' })
    expect(() => setHold(db, { god_id: elsewhere, entity_id: wat, strength: 1 })).toThrow()
  })

  it('a thin veil makes a god one step louder, and counts for the places inside', () => {
    const [town, inn] = [entity('Location', 'Town'), entity('Location', 'Inn')]
    setVeil(db, { entity_id: town, thin: 2 })
    const { veils } = getBigWorld(db, campaign)
    const parents = new Map<number, number | null>([[inn, town], [town, null]])
    expect(veilAt(inn, veils, parents)).toBe(2)
    expect(veilAt(null, veils, parents)).toBe(0)
    // They're on the step after the ones that are done
    const path = { steps: [{ id: 1, name: '', loud: 1 }, { id: 2, name: '', loud: 3 }], at: 0 }
    expect(loudness(path, 0)).toBe(1)
    expect(loudness(path, 2)).toBe(2)
    expect(loudness({ ...path, at: 2 }, 3)).toBe(3)
    setVeil(db, { entity_id: town, thin: null })
    expect(getBigWorld(db, campaign).veils).toEqual([])
    expect(strongest([{ god_id: 1, entity_id: 1, strength: 2, secret: true }, { god_id: 2, entity_id: 1, strength: 2, secret: false }])!.god_id).toBe(2)
  })
})

describe('songs', () => {
  it('only opens web links', () => {
    expect(cleanLink('https://suno.com/song/1')).toBe('https://suno.com/song/1')
    // eslint-disable-next-line no-script-url
    expect(cleanLink('javascript:alert(1)')).toBeNull()
  })
  it('puts chords over the words they stand before', () => {
    expect(chordLines('[G]Down by the [Em]water\n\nPlain')).toEqual([
      [{ chord: 'G', text: 'Down by the ' }, { chord: 'Em', text: 'water' }], [], [{ chord: '', text: 'Plain' }],
    ])
    expect(chordLines('[Verse 1]')).toEqual([[{ chord: '', text: '[Verse 1]' }]])
  })
})

describe('name bank', () => {
  it('hears echoes', () => {
    for (const [a, b] of [['Aldous', 'Aldith'], ['Odo', 'Udo'], ['Odo', 'Ivo'], ['Sister Agnes', 'Agnes Webb'], ['Philip', 'Filip']]) expect(echoes(a!, b!), `${a} ${b}`).toBe(true)
    for (const [a, b] of [['Wat', 'Kit'], ['Increase', 'Yara'], ['Martha', 'Hugh'], ['Giles', 'Brewer']]) expect(echoes(a!, b!), `${a} ${b}`).toBe(false)
  })
  it('offers names that echo nobody', () => {
    const names = freshNames(['Agnes', 'Giles'], 8, () => 0.4)
    expect(names).toHaveLength(8)
    for (const n of names) expect(echoesOf(n, ['Agnes', 'Giles'])).toEqual([])
    expect(new Set(FIRST_NAMES).size).toBe(FIRST_NAMES.length)
  })
})
