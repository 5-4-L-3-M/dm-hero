import { describe, it, expect, beforeEach } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { addPlayerBoard, addPlayerCard, changePlayerCard, findForBoard, getPlayerBoards, setLiveBoard, shownBoard } from '../../server/utils/playerBoards'
import { getLibrary, markPageSeen, setIsPage, setLivePage, shownPage } from '../../server/utils/shownPage'
import { pageHtml, pageTitle } from '../../types/page-words'
import { cleanLayout, withEntryCard } from '../../types/dashboard'

let db: Database.Database
let campaign: number
let book: number
let page: number
const insert = (sql: string, ...values: unknown[]) => Number(db.prepare(sql).run(...values).lastInsertRowid)
const typeId = (name: string) => (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(name) as { id: number }).id
const write = (title: string, content: string, type = 'markdown') => insert('INSERT INTO entity_documents (entity_id, title, content, date, file_type, document_type) VALUES (?, ?, ?, ?, ?, ?)', book, title, content, '2026-01-01', type, 'page')
const seen = (id = page) => (db.prepare('SELECT shown_at FROM entity_documents WHERE id = ?').get(id) as { shown_at: string | null }).shown_at
const stream = () => shownBoard(db, campaign, null)

beforeEach(() => {
  db = getTestDb()
  campaign = insert('INSERT INTO campaigns (name) VALUES (?)', 'Pages')
  book = insert('INSERT INTO entities (type_id, campaign_id, name) VALUES (?, ?, ?)', typeId('Item'), campaign, 'Tide log')
  page = write('Secret: the keeper lies', '> The lamp went out **twice**.\n> I lit it again.')
})

describe('the words of a page', () => {
  it('are plain, safe HTML', () => {
    expect(pageHtml('# Dear Tam\n> *Come* home.\n> Bring rope\n\n- salt\n---\n<script>alert(1)</script> 2 < 3 & "so"')).toBe('<h2>Dear Tam</h2><p><i>Come</i> home.<br>Bring rope</p><p>• salt</p><hr><p>alert(1) 2 &lt; 3 &amp; &quot;so&quot;</p>')
  })
  it('name a linked entry, and leave out pictures, addresses and hidden comments', () => {
    expect(pageHtml('Ask {{npc:7}} or [Bo](npc:9) ![x](/uploads/secret.png)<!-- he did it -->', id => (id === 7 ? 'Ann <b>' : null))).toBe('<p>Ask Ann &lt;b&gt; or Bo</p>')
    expect(pageHtml('Fine <!-- never closed: the twist')).toBe('<p>Fine</p>')
    expect(pageHtml('<img src=x onerror=alert(1)>')).toBe('')
  })
})

describe('holding a page up', () => {
  it('shows its words over the map, never what the DM calls it, and marks it seen', () => {
    expect(stream().page).toBeNull()
    expect(shownPage(db, campaign, page)?.html).toContain('<b>twice</b>')
    expect(seen()).toBeNull()
    expect(setLivePage(db, campaign, page)).toEqual({ page, shown_at: seen() })
    expect(seen()).toBeTruthy()
    expect(stream()).toMatchObject({ show: 'map', page: { id: page } })
    expect(JSON.stringify(stream())).not.toMatch(/Secret|Tide log/)
    setLivePage(db, campaign, null)
    expect(stream().page).toBeNull()
    markPageSeen(db, page, false)
    expect(seen()).toBeNull()
  })
  it('goes away with the page, its entry, or when something else is put on', () => {
    setLivePage(db, campaign, page)
    setLiveBoard(db, campaign, { kind: 'map' })
    expect(getPlayerBoards(db, campaign).page).toBeNull()
    setLivePage(db, campaign, page)
    db.prepare('UPDATE entities SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(book)
    expect(stream().page).toBeNull()
    db.prepare('UPDATE entities SET deleted_at = NULL WHERE id = ?').run(book)
    db.prepare('DELETE FROM entity_documents WHERE id = ?').run(page)
    expect(getPlayerBoards(db, campaign).page).toBeNull()
  })
  it('refuses empty pages, PDFs and other campaigns\' pages', () => {
    const other = insert('INSERT INTO campaigns (name) VALUES (?)', 'Other')
    expect(() => setLivePage(db, campaign, write('Empty', ' \n'))).toThrow()
    expect(() => setLivePage(db, campaign, write('Scan', 'x', 'pdf'))).toThrow()
    expect(() => setLivePage(db, other, page)).toThrow()
    expect(stream().page).toBeNull()
  })
})

describe('a page on a player board', () => {
  it('shows its words but not its title, follows changes, and is seen once the board is on', () => {
    const board = addPlayerBoard(db, campaign, { name: 'Clues' }).id
    const card = addPlayerCard(db, campaign, { kind: 'page', document_id: page, board_id: board, show_name: true })
    expect(card).toMatchObject({ kind: 'page', entity_name: 'Secret: the keeper lies' })
    expect(seen()).toBeNull()
    setLiveBoard(db, campaign, { kind: 'board', board_id: board })
    expect(seen()).toBeTruthy()
    expect(stream().cards).toMatchObject([{ kind: 'page', name: '' }])
    expect(JSON.stringify(stream())).not.toContain('Secret')
    db.prepare('UPDATE entity_documents SET content = ? WHERE id = ?').run('New words', page)
    expect(stream().cards[0]!.html).toBe('<p>New words</p>')
    // It stays a page, and "only you" keeps it back
    expect(changePlayerCard(db, card.id, { kind: 'wanted', only_me: true }).kind).toBe('page')
    expect(stream().cards).toEqual([])
  })
  it('is found by its title or by what it belongs to', () => {
    expect(findForBoard(db, campaign, 'tide', null).map(f => f.kind)).toEqual(['item', 'page'])
    expect(findForBoard(db, campaign, '', 'page')).toMatchObject([{ name: 'Secret: the keeper lies', card: { kind: 'page', document_id: page } }])
  })
})

it('the library has every page with the entry it belongs to', () => {
  expect(getLibrary(db, campaign)).toMatchObject([{ id: page, entity_id: book, entity_name: 'Tide log', shown_at: null }])
  db.prepare('UPDATE entities SET deleted_at = CURRENT_TIMESTAMP WHERE id = ?').run(book)
  expect(getLibrary(db, campaign)).toEqual([])
})

it('an entry gets a card of its own on a dashboard, once, without moving the others', () => {
  const before = cleanLayout([{ i: 'map1', type: 'map', x: 0, y: 0, w: 48, h: 20 }])
  const one = withEntryCard(before, { entry: 'npc', id: 5, name: 'Bo' })
  expect(one[0]).toEqual(before[0])
  expect(one[1]).toMatchObject({ type: 'entry', y: 20, config: { id: 5 } })
  expect(withEntryCard(one, { entry: 'npc', id: 5, name: 'Bo' })).toBe(one)
  expect(withEntryCard(one, { document: 5, id: 5, name: 'Note' })).toHaveLength(3)
  expect(cleanLayout(one)).toEqual(one)
})

describe('letters and plain documents', () => {
  it('a plain document can\'t be shown, on a board or on its own, and comes down when it turns plain', () => {
    setLivePage(db, campaign, page)
    const board = addPlayerBoard(db, campaign, { name: 'Clues' }).id
    addPlayerCard(db, campaign, { kind: 'page', document_id: page, board_id: board })
    setIsPage(db, page, false)
    expect(stream().page).toBeNull()
    expect(shownPage(db, campaign, page)).toBeNull()
    expect(() => setLivePage(db, campaign, page)).toThrow()
    expect(findForBoard(db, campaign, '', 'page')).toEqual([])
    setLiveBoard(db, campaign, { kind: 'board', board_id: board })
    expect(JSON.stringify(stream())).not.toContain('lamp')
    setIsPage(db, page, true)
    expect(shownPage(db, campaign, page)).toBeTruthy()
  })
  it('a champion\'s sheet stays a sheet', () => {
    db.prepare('UPDATE entity_documents SET document_type = ? WHERE id = ?').run('character_sheet', page)
    setIsPage(db, page, true)
    expect(shownPage(db, campaign, page)).toBeNull()
  })
  it('reads a tag out of a title', () => {
    expect(pageTitle('Page 3: The smith (Bo) [Hold] (the twist)')).toEqual({ name: 'Page 3: The smith (Bo)', tag: 'Hold', more: 'the twist' })
    expect(pageTitle('[Draft]')).toEqual({ name: '[Draft]', tag: '', more: '' })
  })
})
