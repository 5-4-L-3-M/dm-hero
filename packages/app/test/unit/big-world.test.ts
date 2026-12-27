import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { addWorldRow, changeWorldRow, getBigWorld, isLocked, lockTarget, playerBoard, setMark } from '../../server/utils/bigWorld'
import { changeBook, getWorldBooks } from '../../server/utils/worldBooks'
import { clusterInBook, isRipe, revealWarnings } from '../../types/bigWorld'
import { cleanMoves } from '../../types/story'

let db: Database.Database
let campaign: number
let npc: number
const insert = (sql: string, ...values: unknown[]) => Number(db.prepare(sql).run(...values).lastInsertRowid)
beforeEach(() => {
  db = getTestDb()
  campaign = insert('INSERT INTO campaigns (name) VALUES (?)', 'Aevum')
  const t = (db.prepare('SELECT id FROM entity_types WHERE name = \'NPC\'').get() as { id: number }).id
  npc = insert('INSERT INTO entities (type_id, campaign_id, name) VALUES (?, ?, ?)', t, campaign, 'Wat')
})

describe('big world', () => {
  it('keeps boards with their cards in order', () => {
    const board = addWorldRow(db, 'boards', { campaignId: campaign, name: 'Missing Post' })
    addWorldRow(db, 'board_cards', { board_id: board, title: 'Lost goat' })
    const wat = addWorldRow(db, 'board_cards', { board_id: board, title: 'Wat', entity_id: npc, reward: '5 gp' })
    changeWorldRow(db, 'board_cards', wat, { sort_order: -1, state: 'nonsense' })
    const [b] = getBigWorld(db, campaign).boards
    expect(b!.cards.map(c => c.title)).toEqual(['Wat', 'Lost goat'])
    expect(b!.cards[0]).toMatchObject({ entity_name: 'Wat', entity_type: 'NPC', state: 'open', reward: '5 gp' })
    expect(() => addWorldRow(db, 'board_cards', { board_id: board, title: ' ' })).toThrow()
    // Its own picture wins over the entry's; without one, the entry's is back
    db.prepare('UPDATE entities SET image_url = ? WHERE id = ?').run('wat.png', npc)
    const picture = () => getBigWorld(db, campaign).boards[0]!.cards[0]!.image_url
    expect(picture()).toBe('wat.png')
    changeWorldRow(db, 'board_cards', wat, { image: 'sketch.png' })
    expect(picture()).toBe('sketch.png')
    changeWorldRow(db, 'board_cards', wat, { image: '../secret.png' })
    expect(picture()).toBe('wat.png')
  })

  it('a truth ripens as clues are found, and warns on scenes that hold one', () => {
    const id = addWorldRow(db, 'truths', { campaignId: campaign, title: 'The river', needed: 2, clues: [{ text: 'Uphill water', found: true }, { text: 'The seal', beat_id: 7 }] })
    let [t] = getBigWorld(db, campaign).truths
    expect(isRipe(t!)).toBe(false)
    expect(revealWarnings(7, [t!])).toEqual([{ id, title: 'The river', left: 0, ripe: false }])
    expect(revealWarnings(8, [t!])).toEqual([])
    changeWorldRow(db, 'truths', id, { clues: t!.clues.map(c => ({ ...c, found: true })) })
    ;[t] = getBigWorld(db, campaign).truths
    expect(isRipe(t!)).toBe(true)
    expect(revealWarnings(7, [t!])).toEqual([])
  })

  it('marks things and knows which requests a lock stops', () => {
    setMark(db, { target: 'entity', id: npc, state: 'locked', source: 'Session 9' })
    expect(isLocked(db, 'entity', npc)).toBe(true)
    expect(lockTarget(`/api/npcs/${npc}`)).toEqual({ target: 'entity', id: npc })
    expect(lockTarget('/api/story/beats/4')).toEqual({ target: 'beat', id: 4 })
    expect(lockTarget('/api/story/order')).toBeNull()
    setMark(db, { target: 'entity', id: npc, state: null })
    expect(getBigWorld(db, campaign).marks).toEqual([])
    expect(() => setMark(db, { target: 'beat', id: 999, state: 'canon' })).toThrow()
  })

  it('keeps decisions and harvest with what they are about', () => {
    addWorldRow(db, 'decisions', { campaignId: campaign, question: 'Watched or empty?', options: ['Watched', '', 'Empty'], entity_id: npc })
    addWorldRow(db, 'harvest', { campaignId: campaign, text: 'Rope is 1 gp', kind: 'clash' })
    const w = getBigWorld(db, campaign)
    expect(w.decisions[0]).toMatchObject({ options: ['Watched', 'Empty'], state: 'open', entity_name: 'Wat' })
    expect(w.harvest[0]).toMatchObject({ kind: 'clash', state: 'new', entity_name: null })
  })
})

describe('books, player boards and faction moves', () => {
  const place = (name: string, parent: number | null, type = 'shop') => {
    const t = (db.prepare('SELECT id FROM entity_types WHERE name = \'Location\'').get() as { id: number }).id
    return insert('INSERT INTO entities (type_id, campaign_id, name, parent_entity_id, metadata) VALUES (?, ?, ?, ?, ?)', t, campaign, name, parent, JSON.stringify({ type }))
  }

  it('a book works out its home and everything inside it, until the DM picks', () => {
    const town = place('Low-Fields', null, 'town')
    const forge = place('Forge', town)
    const attic = place('Attic', forge)
    const far = place('Far tower', null)
    const [first] = getWorldBooks(db, campaign)
    insert('INSERT INTO roster_places (campaign_id, location_id, book_id) VALUES (?, ?, ?)', campaign, forge, first!.id)
    let [b] = getWorldBooks(db, campaign)
    expect(b).toMatchObject({ home_id: town, home_name: 'Low-Fields' })
    expect([...b!.location_ids].sort((x, y) => x - y)).toEqual([town, forge, attic])
    expect(clusterInBook({ location_id: attic }, [], b!)).toBe(true)
    expect(clusterInBook({ location_id: null }, [{ location_id: far }, { location_id: null }], b!)).toBe(false)

    changeBook(db, first!.id, campaign, { home_id: far, rules: 'No fires after dark', color: '#3fa777' })
    ;[b] = getWorldBooks(db, campaign)
    expect(b).toMatchObject({ home_id: far, rules: 'No fires after dark', color: '#3fa777' })
    expect(b!.location_ids).toContain(far)
  })

  it('the stream only gets boards for players, without who a card is about', () => {
    const secret = addWorldRow(db, 'boards', { campaignId: campaign, name: 'Mine' })
    addWorldRow(db, 'board_cards', { board_id: secret, title: 'Wat did it' })
    expect(playerBoard(db, campaign, secret).active).toBe(false)
    const wanted = addWorldRow(db, 'boards', { campaignId: campaign, name: 'Wanted', for_players: true })
    addWorldRow(db, 'board_cards', { board_id: wanted, title: 'Have you seen this man?', entity_id: npc })
    addWorldRow(db, 'board_cards', { board_id: wanted, title: 'Old news', state: 'done' })
    const shown = playerBoard(db, campaign, null)
    expect(shown).toMatchObject({ active: true, name: 'Wanted' })
    expect(shown.cards).toHaveLength(1)
    expect(JSON.stringify(shown)).not.toContain('Wat')
  })

  it('faction moves stay within three ticks either way', () => {
    expect(cleanMoves([{ text: ' Bribe the guard ', ticks: 9 }, { text: '', ticks: 1 }, { text: 'Lose a ship', ticks: -8 }])).toEqual([
      { text: 'Bribe the guard', ticks: 3 }, { text: 'Lose a ship', ticks: -3 },
    ])
  })
})
