import { describe, it, expect, beforeEach, vi } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { getCards, saveCard, sceneToCards, setOption } from '../../server/utils/cards'
import { addBlock, changeBlock, getBlocks, getLastScenes } from '../../server/utils/tonight'
import { DEFAULT_CARD_SLOTS, cardFromDescription, cardsFromScene, cleanSlots } from '../../types/cards'
import { sceneBlockOf, sceneRole, sharedPlace, tonightPlaces } from '../../types/tonight'
import { cleanCheckEdits } from '../../types/checks'

let db: Database.Database
let campaign: number
vi.mock('../../server/utils/db', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/utils/db')>()
  return { ...original, getDb: () => db }
})

const insert = (sql: string, ...values: unknown[]) => Number(db.prepare(sql).run(...values).lastInsertRowid)
function add(type: string, name: string, description: string | null = null) {
  const t = (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(type) as { id: number }).id
  return insert('INSERT INTO entities (type_id, campaign_id, name, description) VALUES (?, ?, ?, ?)', t, campaign, name, description)
}
function beat(title: string, more: Record<string, unknown> = {}, people: number[] = []) {
  const row = { campaign_id: campaign, title, kind: 'scene', status: 'ready', tray_order: 0, ...more }
  const id = insert(`INSERT INTO story_beats (${Object.keys(row)}) VALUES (${Object.keys(row).map(() => '?')})`, ...Object.values(row))
  for (const p of people) insert('INSERT INTO story_beat_entities (beat_id, entity_id) VALUES (?, ?)', id, p)
  return id
}
beforeEach(() => {
  db = getTestDb()
  campaign = insert('INSERT INTO campaigns (name) VALUES (?)', 'Aevum')
})

const MERRY = 'Owner of the Goose. Got the bar.\n\nLook: burn scars on the hands. Manner: laughs at bad news.\nPetty move: reports the Heron.'

describe('people cards', () => {
  it('reads look and manner out of a description and leaves the rest', () => {
    expect(cardFromDescription(MERRY, DEFAULT_CARD_SLOTS)).toEqual({
      lines: { look: 'burn scars on the hands.', talk: 'laughs at bad news.' },
      rest: 'Owner of the Goose. Got the bar.\n\nPetty move: reports the Heron.',
    })
    const plain = 'He knows: nothing here. They look: tired'
    expect(cardFromDescription(plain, DEFAULT_CARD_SLOTS)).toEqual({ lines: {}, rest: plain })
  })

  it('shows written lines, and keeps one copy after the first edit', () => {
    const merry = add('NPC', 'Merry Wellbeloved', MERRY)
    expect(getCards(db, campaign).cards[merry]).toMatchObject({ look: 'burn scars on the hands.' })
    saveCard(db, { id: merry, campaign_id: campaign }, { look: 'horns and burn scars', nonsense: 'x' })
    expect(getCards(db, campaign).cards[merry]).toEqual({ look: 'horns and burn scars', talk: 'laughs at bad news.' })
    expect((db.prepare('SELECT description AS d FROM entities WHERE id = ?').get(merry) as { d: string }).d).toBe('Owner of the Goose. Got the bar.\n\nPetty move: reports the Heron.')
  })

  it('moves people out of a scene onto their cards; everything else stays', () => {
    const merry = add('NPC', 'Merry Wellbeloved')
    const jem = add('NPC', 'Jem Hackwood')
    const body = [
      'WHO\'S HERE', '- Merry Wellbeloved: owner.', '\u2800',
      'MERRY', '- LOOK: horns, burn scars.', '- TALK: laughs at bad news.', '- PETTY: reports the Heron.', '\u2800',
      'JEM HACKWOOD', '- LOOK: olive-green skin.', '\u2800',
      'HOOKS', '- LOOK: not a person here.',
    ].join('\n')
    const id = beat('The Drowned Goose', { body }, [merry, jem])
    expect(sceneToCards(db, id, false).cards).toHaveLength(2)
    expect(getCards(db, campaign).cards).toEqual({})
    sceneToCards(db, id, true)
    expect(getCards(db, campaign).cards).toEqual({ [merry]: { look: 'horns, burn scars.', talk: 'laughs at bad news.' }, [jem]: { look: 'olive-green skin.' } })
    expect((db.prepare('SELECT body FROM story_beats WHERE id = ?').get(id) as { body: string }).body)
      .toBe('WHO\'S HERE\n- Merry Wellbeloved: owner.\n\u2800\nMERRY\n- PETTY: reports the Heron.\n\u2800\nHOOKS\n- LOOK: not a person here.')
    expect(sceneToCards(db, id, true).cards).toEqual([])
  })

  it('never guesses between two people with the same first name', () => {
    expect(cardsFromScene('PIRAN\n- LOOK: burly', [{ id: 1, name: 'Piran A' }, { id: 2, name: 'Piran B' }], DEFAULT_CARD_SLOTS)).toEqual({ cards: [], rest: 'PIRAN\n- LOOK: burly' })
  })

  it('uses the slots the DM names', () => {
    setOption(db, campaign, 'card_slots', cleanSlots([{ label: 'Secret' }, { label: ' ' }, { key: 'look', label: 'Face', color: 'red' }]))
    const { slots } = getCards(db, campaign)
    expect(slots.map(s => [s.key, s.label])).toEqual([['secret', 'Secret'], ['look', 'Face']])
    expect(cleanSlots([])).toHaveLength(4)
  })
})

describe('the Tonight page', () => {
  it('starts from the DM\'s own page, and removed boxes stay gone', () => {
    db.prepare('INSERT INTO dm_reference_sections (campaign_id, title, body, sort_order) VALUES (?, ?, ?, 0)').run(campaign, 'Tonight: Session 9', '## Before you start\n- Henry: 1 exhaustion\n\n## Low-Fields rules\n- No worship\n\n## Don\'t\n- No god speaks')
    const blocks = getBlocks(db, campaign)
    expect(blocks.find(b => b.config.name === 'before')!.body).toBe('- Henry: 1 exhaustion')
    expect(blocks.find(b => b.config.name === 'town')).toMatchObject({ title: 'Low-Fields rules', body: '- No worship' })
    expect(blocks.find(b => b.kind === 'notyet')!.body).toBe('- No god speaks')
    db.prepare('DELETE FROM tonight_blocks WHERE campaign_id = ?').run(campaign)
    expect(getBlocks(db, campaign)).toEqual([])
    const own = addBlock(db, campaign, { kind: 'text', title: 'Prices', body: 'Ale 4 cp', side: true })
    expect(changeBlock(db, own.id, { color: '#4f8fe0' })).toMatchObject({ title: 'Prices', body: 'Ale 4 cp', side: true, color: '#4f8fe0' })
    expect(changeBlock(db, own.id, { title: '' }).title).toBeNull()
  })

  it('sorts scenes until they are moved by hand', () => {
    const blocks = getBlocks(db, campaign)
    const list = (role: string) => blocks.find(b => b.config.role === role)!.id
    expect(sceneRole({ title: 'S9 · (if they go) Witcher Camp', status: 'ready' })).toBe('maybe')
    expect(sceneBlockOf({ title: 'Burial', status: 'ready' }, blocks)).toBe(list('order'))
    expect(sceneBlockOf({ title: 'A raven follows Moros', status: 'idea' }, blocks)).toBe(list('ideas'))
    expect(sceneBlockOf({ title: 'Burial', status: 'ready', tonight_block_id: list('maybe') }, blocks)).toBe(list('maybe'))
    expect(sceneBlockOf({ title: 'Burial', status: 'ready', tonight_block_id: 9999 }, blocks)).toBe(list('order'))
    expect(sceneBlockOf({ title: '(if they go) Camp', status: 'ready' }, blocks.filter(b => b.config.role === 'order'))).toBe(list('order'))
  })

  it('knows the last session each champion had a scene in', () => {
    const [henry, moros, lyra] = ['Henry', 'Moros', 'Lyra'].map(n => add('Player', n)) as [number, number, number]
    const session = [1, 2, 3].map(n => insert('INSERT INTO sessions (campaign_id, session_number, title) VALUES (?, ?, ?)', campaign, n, `S${n}`))
    const line = insert('INSERT INTO story_lines (campaign_id, name, color, sort_order, kind, player_id) VALUES (?, ?, 1, 0, ?, ?)', campaign, 'Lyra\'s line', 'champion', lyra)
    const cluster = insert('INSERT INTO story_clusters (campaign_id, storyline_id, title, sort_order) VALUES (?, ?, ?, 0)', campaign, line, 'Thornwood')
    beat('one', { status: 'played', played_session_id: session[0] }, [henry])
    beat('two', { status: 'played', played_session_id: session[1] })
    beat('three', { status: 'played', played_session_id: session[2], cluster_id: cluster })
    expect(getLastScenes(db, campaign)).toEqual({ [henry]: 1, [moros]: null, [lyra]: 3 })
  })

  it('puts people where they are set to be, and everyone else down as connected', () => {
    // 1 town > 2 inn; 9 = another city
    const parents: Record<number, number | null> = { 1: null, 2: 1, 9: null }
    const parentOf = (id: number) => parents[id] ?? null
    const npc = (id: number) => ({ id, name: `N${id}`, type: 'NPC' })
    const scene = { id: 5, title: 'Market day', location_id: 1, entities: [npc(10), npc(11), npc(12), { id: 20, name: 'Hero', type: 'Player' }] } as unknown as StoryBeat
    const loose = { id: 6, title: 'A raven', location_id: null, entities: [npc(10)] } as unknown as StoryBeat
    const know = { whereabouts: { 10: 2, 11: 9 }, parentOf }
    const see = (here?: Record<string, boolean>) => tonightPlaces([scene, loose], { ...know, here }).map(c => [c.key, c.around, c.there.map(e => e.id), c.connected.map(e => e.id), c.champions.length])
    expect(see()).toEqual([['p2', false, [10], [], 0], ['p1', true, [], [11, 12], 1], ['b6', false, [], [10], 0]])
    // By hand: 12 is at the inn, 10 isn't after all
    expect(see({ '2:12': true, '2:10': false })).toEqual([['p2', false, [12], [10], 0], ['p1', true, [], [11, 12], 1], ['b6', false, [], [10], 0]])
    expect(sharedPlace([2, 1], parentOf)).toBe(1)
    expect(sharedPlace([2, 9], parentOf)).toBeNull()
  })

  it('keeps only real changes to the check guide', () => {
    expect(cleanCheckEdits({ stealth: { when: 'Being quiet', examples: '' }, insight: { when: 'Reading a person' }, juggling: { when: 'x' } })).toEqual({ stealth: { when: 'Being quiet' } })
  })
})
