import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { addPlayerBoard, addPlayerCard, addString, backdrop, changePlayerBoard, changePlayerCard, changeString, findForBoard, getPlayerBoards, removePlayerBoard, setFrame, setLiveBoard, shownBoard, shownPicture } from '../../server/utils/playerBoards'
import { addWorldRow, changeWorldRow } from '../../server/utils/bigWorld'
import { cardClass, cardTop, freeSpot, isMoney, nameOfFile } from '../../types/player-board'

// What players see where the map is: only what was switched on, and nothing that gives the rest away
let db: Database.Database
let campaign: number
let baker: number
let board: number
const insert = (sql: string, ...values: unknown[]) => Number(db.prepare(sql).run(...values).lastInsertRowid)
const typeId = (name: string) => (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(name) as { id: number }).id
const entity = (type: string, name: string, image: string | null = null, meta: object = {}) => insert('INSERT INTO entities (type_id, campaign_id, name, image_url, metadata) VALUES (?, ?, ?, ?, ?)', typeId(type), campaign, name, image, JSON.stringify(meta))
const seen = () => shownBoard(db, campaign, null)

beforeEach(() => {
  db = getTestDb()
  campaign = insert('INSERT INTO campaigns (name) VALUES (?)', 'Boards')
  baker = entity('NPC', 'Marta Quill', 'marta-quill.png', { race: 'half_elf', class: ['baker'] })
  board = addPlayerBoard(db, campaign, { name: 'Who did it' }).id
  setLiveBoard(db, campaign, { kind: 'board', board_id: board })
})

describe('what players get', () => {
  it('has a picture behind the cards without its file name, until a look is picked', () => {
    changePlayerBoard(db, board, { image: 'mayors-secret-cellar.png' })
    expect(seen().backdrop).toContain(`board=${board}`)
    expect(JSON.stringify(seen())).not.toContain('cellar')
    expect(backdrop(db, board)).toBe('mayors-secret-cellar.png')
    changePlayerBoard(db, board, { name: 'Clues' })
    expect(seen().backdrop).not.toBeNull()
    changePlayerBoard(db, board, { image: '../../etc/passwd' })
    expect(seen().backdrop).toBeNull()
    changePlayerBoard(db, board, { image: 'a.png' })
    changePlayerBoard(db, board, { look: 'planks' })
    expect(seen()).toMatchObject({ look: 'planks', backdrop: null })
  })

  it('shows the picture and keeps the name, info and file name to itself', () => {
    const card = addPlayerCard(db, campaign, { entity_id: baker, board_id: board })
    expect(card).toMatchObject({ entity_name: 'Marta Quill', info: 'Baker, half elf', show_picture: true, show_name: false })
    const text = JSON.stringify(seen())
    expect(seen().cards[0]).toMatchObject({ name: '', info: '', amount: '', shape: 'person' })
    for (const secret of ['Marta', 'marta', 'elf', 'Baker', 'Who did it']) expect(text).not.toContain(secret)
    expect(shownPicture(db, card.id)).toBe('marta-quill.png')

    changePlayerCard(db, card.id, { show_name: true, show_info: true })
    expect(seen().cards[0]).toMatchObject({ name: 'Marta Quill', info: 'Baker, half elf' })
    changePlayerCard(db, card.id, { title: 'A baker' })
    expect(JSON.stringify(seen())).not.toContain('Quill')
  })

  it('a hidden picture can\'t be fetched either, and the card stays as an empty photo', () => {
    const card = addPlayerCard(db, campaign, { entity_id: baker, board_id: board })
    changePlayerCard(db, card.id, { show_picture: false })
    expect(seen().cards[0]).toMatchObject({ picture: null, name: '', shape: 'person' })
    expect(shownPicture(db, card.id)).toBeNull()
    changePlayerCard(db, card.id, { show_name: true })
    expect(seen().cards[0]).toMatchObject({ picture: null, name: 'Marta Quill' })
  })

  it('a photo can lose its pin and paper, and is a whole poster again as a poster', () => {
    const card = addPlayerCard(db, campaign, { image: 'cutout.png', board_id: board })
    expect(seen().cards[0]).toMatchObject({ no_pin: false, no_paper: false })
    changePlayerCard(db, card.id, { no_pin: true })
    expect(cardClass(seen().cards[0]!)).toBe('pb-card pb-card--photo pb-nopin')
    changePlayerCard(db, card.id, { no_paper: true })
    expect(cardClass(seen().cards[0]!)).toBe('pb-card pb-card--photo pb-nopin pb-bare')
    changePlayerCard(db, card.id, { kind: 'wanted' })
    expect(cardClass(seen().cards[0]!)).toBe('pb-card pb-card--wanted')
  })

  it('never gets On deck, "only you" cards or the strings to them', () => {
    const deck = addPlayerCard(db, campaign, { entity_id: baker })
    const a = addPlayerCard(db, campaign, { kind: 'note', title: 'The gate shuts at dusk', board_id: board })
    const b = addPlayerCard(db, campaign, { kind: 'note', title: 'It was the mayor', board_id: board, only_me: true })
    addString(db, { a: b.id, b: a.id })
    expect(seen().cards.map(c => c.name)).toEqual(['The gate shuts at dusk'])
    expect(seen().strings).toEqual([])
    expect(shownPicture(db, deck.id)).toBeNull()
    changePlayerCard(db, b.id, { only_me: false })
    expect(seen().strings).toEqual([{ a: a.id, b: b.id, color: null }])
    changeString(db, getPlayerBoards(db, campaign).strings[0]!.id, { color: '#3f7fc4' })
    expect(seen().strings[0]!.color).toBe('#3f7fc4')
  })

  it('shows the DM\'s own words under a picture, never the name with them', () => {
    const cellar = entity('Location', 'The Mayor\'s Cellar')
    const card = addPlayerCard(db, campaign, { entity_id: cellar, board_id: board, caption: ' Where does this lead? ', pin: '#4f9a4a' })
    expect(seen().cards[0]).toMatchObject({ caption: 'Where does this lead?', name: '', picture: null, shape: 'place', pin: '#4f9a4a' })
    expect(JSON.stringify(seen())).not.toContain('Mayor')
    // The photo fills in by itself
    db.prepare('UPDATE entities SET image_url = ? WHERE id = ?').run('cellar.png', cellar)
    expect(seen().cards[0]!.picture).toContain(`card=${card.id}`)
    changePlayerCard(db, card.id, { caption: '', pin: 'url(x)' })
    expect(seen().cards[0]).toMatchObject({ caption: '', pin: null })
  })

  it('an amount is empty until it\'s shown, an empty note isn\'t there yet', () => {
    const money = addPlayerCard(db, campaign, { kind: 'money', amount: '250 gp', title: 'Reward', board_id: board })
    addPlayerCard(db, campaign, { kind: 'note', board_id: board })
    expect(seen().cards).toHaveLength(1)
    expect(seen().cards[0]).toMatchObject({ amount: '', name: '' })
    changePlayerCard(db, money.id, { show_amount: true })
    expect(seen().cards[0]!.amount).toBe('250 gp')
  })
})

describe('posters and the shape of the board', () => {
  it('turns a photo into a missing poster and back, with nothing revealed on the way', () => {
    const card = addPlayerCard(db, campaign, { entity_id: baker, board_id: board, amount: '40 gp' })
    // "Baker, half elf" isn't where anyone was last seen
    expect(changePlayerCard(db, card.id, { kind: 'missing' })).toMatchObject({ kind: 'missing', info: null })
    expect(seen().cards[0]).toMatchObject({ head: 'MISSING', stamp: '', name: '', amount: '', info: '' })
    changePlayerCard(db, card.id, { info: 'By the old mill', show_info: true, stamp: 'FOUND', head: 'Lost baker' })
    expect(seen().cards[0]).toMatchObject({ head: 'Lost baker', stamp: 'FOUND', info: 'By the old mill', amount: '' })
    changePlayerCard(db, card.id, { kind: 'photo' })
    expect(seen().cards[0]).toMatchObject({ kind: 'photo', head: '', stamp: '' })
    expect(changePlayerCard(db, card.id, { kind: 'note' }).kind).toBe('photo')
  })

  it('a blank poster can become someone\'s, without giving their name away', () => {
    const card = addPlayerCard(db, campaign, { kind: 'missing', board_id: board, show_name: true, show_info: true })
    expect(seen().cards[0]).toMatchObject({ picture: null, name: '' })
    expect(changePlayerCard(db, card.id, { entity_id: baker, image: null })).toMatchObject({ entity_name: 'Marta Quill', entity_image: 'marta-quill.png', show_name: false, show_info: false })
    expect(seen().cards[0]!.picture).toContain(`card=${card.id}`)
    expect(JSON.stringify(seen())).not.toContain('Marta')
    expect(() => changePlayerCard(db, card.id, { entity_id: 99999 })).toThrow()
  })

  it('takes the shape OBS reports, and keeps every pin on the board', () => {
    expect(seen().ratio).toBeCloseTo(16 / 9)
    setFrame(db, campaign, 1286 / 950)
    expect(seen().ratio).toBeCloseTo(1.354)
    expect(getPlayerBoards(db, campaign).ratio).toBeCloseTo(1.354)
    expect(() => setFrame(db, campaign, 'wide')).toThrow()
    expect(cardTop({ y: 0, w: 16 }, 1.354)).toBeGreaterThan(1)
    expect(cardTop({ y: 30, w: 16 }, 1.354)).toBe(30)
  })
})

describe('what is on the stream', () => {
  it('is the map until a board is, and again when that board is deleted', () => {
    expect(seen().show).toBe('board')
    setLiveBoard(db, campaign, { kind: 'map' })
    expect(seen()).toMatchObject({ show: 'map', cards: [] })
    // The DM's own preview works without putting it on
    expect(shownBoard(db, campaign, board).show).toBe('board')
    setLiveBoard(db, campaign, { kind: 'board', board_id: board })
    removePlayerBoard(db, board)
    expect(seen().show).toBe('map')
    expect(getPlayerBoards(db, campaign).live).toBeNull()
  })

  it('can be a quest board, but only one that is for players', () => {
    const quests = addWorldRow(db, 'boards', { campaignId: campaign, name: 'Wanted' })
    expect(() => setLiveBoard(db, campaign, { kind: 'quest', board_id: quests })).toThrow()
    changeWorldRow(db, 'boards', quests, { for_players: true })
    setLiveBoard(db, campaign, { kind: 'quest', board_id: quests })
    expect(seen()).toMatchObject({ show: 'quest', quest: quests })
    changeWorldRow(db, 'boards', quests, { for_players: false })
    expect(seen().show).toBe('map')
  })
})

describe('moving cards around', () => {
  it('from On deck to a free spot and back, keeping what was typed', () => {
    addPlayerCard(db, campaign, { entity_id: baker, board_id: board, x: 4, y: 7 })
    const card = addPlayerCard(db, campaign, { kind: 'note', title: 'Follow the river' })
    const up = changePlayerCard(db, card.id, { board_id: board })
    expect(Math.hypot(up.x - 4, up.y - 7)).toBeGreaterThan(30)
    expect(changePlayerCard(db, card.id, { board_id: null })).toMatchObject({ board_id: null, title: 'Follow the river' })
  })

  it('refuses other campaigns\' entries and boards, and file paths', () => {
    const other = insert('INSERT INTO campaigns (name) VALUES (?)', 'Other')
    expect(() => addPlayerCard(db, other, { entity_id: baker })).toThrow()
    expect(() => addPlayerCard(db, other, { kind: 'note', board_id: board })).toThrow()
    expect(() => addPlayerCard(db, campaign, { image: '../../secret.png' })).toThrow()
  })

  it('finds room on a full board too', () => {
    const taken: { x: number, y: number, w: number }[] = []
    for (let i = 0; i < 12; i++) taken.push({ ...freeSpot(taken, 16), w: 16 })
    expect(new Set(taken.map(t => `${t.x},${t.y}`)).size).toBe(12)
    expect(taken.every(t => t.x >= 0 && t.x + 16 <= 100)).toBe(true)
  })
})

describe('adding anything', () => {
  it('finds people, items, money and pictures by any part of the name', () => {
    entity('Item', 'Brass Quill')
    entity('Quest', 'The Lost Bell', null, { reward: '100 gp' })
    insert('INSERT INTO entity_images (entity_id, image_url, caption) VALUES (?, ?, ?)', baker, 'oven.png', 'The burnt oven')
    expect(findForBoard(db, campaign, 'quill', null).map(f => [f.name, f.kind])).toEqual([['Brass Quill', 'item'], ['Marta Quill', 'person'], ['The burnt oven', 'picture']])
    expect(findForBoard(db, campaign, 'oven', null)[0]).toMatchObject({ kind: 'picture', image: 'oven.png' })
    expect(findForBoard(db, campaign, 'bell', 'money')[0]).toMatchObject({ name: '100 gp', card: { kind: 'money', amount: '100 gp' } })
    expect(findForBoard(db, campaign, '50 gp', null)[0]).toMatchObject({ key: 'typed', kind: 'money' })
    expect(findForBoard(db, campaign, '', 'person').map(f => f.name)).toEqual(['Marta Quill'])
  })

  it('names a picture after its file, unless the name says nothing', () => {
    expect(nameOfFile('old-stone_bridge (2).png')).toBe('Old stone bridge')
    expect(nameOfFile('Größer Turm.jpg')).toBe('Größer Turm')
    for (const f of ['IMG_2231.jpg', 'image.png', 'Screenshot 2026-01-02.png', 'Gemini_Generated_Image_ab12cd34.png', 'a19273cf-4fb8-4e20-8a5a-4211a12bac8d.jpg', '1234.png']) expect(nameOfFile(f)).toBeNull()
  })

  it('knows money when it sees it', () => {
    for (const yes of ['50 gp', '12 gold', '3sp 4cp', '1,200 gp', '75']) expect(isMoney(yes), yes).toBe(true)
    for (const no of ['gp', 'br', 'The 50 gp', '3 doors down the hall']) expect(isMoney(no), no).toBe(false)
  })
})
