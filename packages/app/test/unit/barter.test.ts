import { beforeAll, describe, expect, it, vi } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { isOnBoard, tradeBalance, wantedRow } from '../../types/shop'
import { barter, undoBarter } from '../../server/utils/barter'
import { addBoardShop, changeBoardShop, shownShop } from '../../server/utils/boardShop'
import { getInventoryEntries } from '../../server/utils/inventory'
import { createShopItem, getPurse, getShopItem, listShopItems, sellOffers, sellShopItem, setPurse, shopStalls } from '../../server/utils/shop'
import { DEFAULT_DENOMINATIONS as D } from '../../types/coins'

describe('barter counter', () => {
  let db: Database.Database
  let campaignId: number, shop: number, player: number, mushrooms: number, lute: number, bag: number, luteBag: number
  const entity = (type: string, name: string, meta = {}, parent: number | null = null) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata, parent_entity_id) SELECT id, ?, ?, ?, ? FROM entity_types WHERE name = ?').run(campaignId, name, JSON.stringify(meta), parent, type).lastInsertRowid)
  const carry = (item: number, notes: object) => Number(db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type, notes) VALUES (?, ?, \'carries\', ?)').run(player, item, JSON.stringify(notes)).lastInsertRowid)
  const has = (item: number) => getInventoryEntries(db, player).find(e => e.item_id === item)
  const all = () => JSON.stringify([listShopItems(db, shop).map(i => [i.id, i.stock]), db.prepare('SELECT * FROM entity_relations WHERE from_entity_id = ? ORDER BY id').all(player), getPurse(db, player, D)])

  beforeAll(() => {
    vi.stubGlobal('useStorage', () => ({ getItem: async () => null }))
    db = getTestDb()
    campaignId = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Barter Test').lastInsertRowid)
    for (const [code, rate, main] of [['CP', 1, 0], ['SP', 10, 0], ['GP', 100, 1], ['PP', 1000, 0]] as const) db.prepare('INSERT INTO currencies (campaign_id, code, name, symbol, exchange_rate, is_default) VALUES (?, ?, ?, ?, ?, ?)').run(campaignId, code, code, code, rate, main)
    shop = entity('Location', 'Tansy\'s Stall', { type: 'Shop' })
    player = entity('Player', 'Bram Oakes')
    mushrooms = entity('Item', 'Cave mushrooms', { value: 1 })
    lute = entity('Item', 'Old lute')
    bag = carry(mushrooms, { quantity: 5, text: 'picked at dusk' })
    luteBag = carry(lute, { quantity: 1, equipped: true, text: 'from Gran' })
    setPurse(db, player, { PP: 0, GP: 3, SP: 0, CP: 0 })
  })

  it('knows what a shop needs', () => {
    const rows = [{ item_id: null, name: 'Food, seed or tools', part: 'wanted' as const }, { item_id: 7, name: 'Silver', part: 'wanted' as const }, { item_id: null, name: 'rope', part: null }]
    expect(wantedRow(rows, { item_id: 1, name: 'Smith\'s tool' })).toBe(rows[0])
    expect(wantedRow(rows, { item_id: 7, name: 'Ring' })).toBe(rows[1])
    expect(wantedRow(rows, { item_id: 2, name: 'Rope' })).toBeUndefined()
    expect(wantedRow(rows, { item_id: 2, name: 'Toolbox lid' })).toBeUndefined()
    expect(tradeBalance(100, 98).even).toBe(true)
    expect(tradeBalance(100, 60)).toEqual({ diff: 40, even: false })
  })

  it('moves both sides at once and takes it all back', () => {
    const rope = createShopItem(db, shop, { name: 'Rope', price_cp: 100, stock: 2 })
    createShopItem(db, shop, { name: 'Mushrooms and herbs', part: 'wanted', extra_pct: 100 })
    expect(sellOffers(db, shop, player).offers.find(o => o.item_id === mushrooms)).toMatchObject({ value_cp: 100, offer_cp: 100, trade_cp: 200, wanted: 100 })
    const before = all()
    const { id } = barter(db, { locationId: shop, playerId: player, give: [{ relation_id: bag, quantity: 2 }, { relation_id: luteBag, worth_cp: 350 }], get: [{ shop_item_id: rope.id }], give_cp: 50, get_cp: 0 })
    expect(has(mushrooms)).toMatchObject({ quantity: 3, text: 'picked at dusk' })
    expect(has(lute)).toBeUndefined()
    expect(getShopItem(db, rope.id)!.stock).toBe(1)
    expect(has(getShopItem(db, rope.id)!.item_id!)!.quantity).toBe(1)
    expect(getPurse(db, player, D)).toMatchObject({ GP: 2, SP: 5 })
    expect(listShopItems(db, shop).find(i => i.item_id === lute)).toMatchObject({ price_cp: 350, stock: 1, is_service: false })
    expect(listShopItems(db, shop).find(i => i.item_id === mushrooms)).toMatchObject({ stock: 2, part: null })
    undoBarter(db, id)
    expect(all()).toBe(before)
    expect(has(lute)).toMatchObject({ equipped: true, text: 'from Gran' })
    expect(() => undoBarter(db, id)).toThrow()
  })

  it('does all of it or nothing', () => {
    const rope = listShopItems(db, shop).find(i => i.name === 'Rope')!
    const before = all()
    const base = { locationId: shop, playerId: player }
    expect(() => barter(db, { ...base, give: [{ relation_id: bag }], get: [{ shop_item_id: rope.id, quantity: 3 }] })).toThrow('Not enough in stock')
    expect(() => barter(db, { ...base, give: [{ relation_id: bag, quantity: 3 }, { relation_id: bag, quantity: 3 }] })).toThrow('have that many')
    expect(() => barter(db, { ...base, give: [{ relation_id: bag }], give_cp: 99999 })).toThrow('Not enough coin')
    expect(() => barter(db, { ...base, give: [{ relation_id: bag }], give_cp: -5 })).toThrow()
    expect(() => barter(db, { ...base, get: [{ shop_item_id: listShopItems(db, shop).find(i => i.part === 'wanted')!.id }] })).toThrow('for sale')
    expect(() => barter(db, base)).toThrow('Nothing')
    expect(all()).toBe(before)
  })

  it('won\'t take a trade back over something newer', () => {
    const { id } = barter(db, { locationId: shop, playerId: player, give: [{ relation_id: bag }] })
    db.prepare('UPDATE entity_relations SET notes = ? WHERE id = ?').run('{"quantity":1}', bag)
    expect(() => undoBarter(db, id)).toThrow('changed since')
  })

  it('shows players only what\'s theirs to see', async () => {
    const secret = createShopItem(db, shop, { name: 'Stolen crown', price_cp: 9000, secret: true, on_board: true })
    createShopItem(db, shop, { name: 'Call the guard if they ask', part: 'reminder', description: 'DM words' })
    createShopItem(db, shop, { name: 'Locked chest', price_cp: 10, requirement: 'knows the password' })
    createShopItem(db, shop, { name: 'Mending', price_cp: 5, price_note: 'per item' })
    createShopItem(db, shop, { name: 'Lantern', price_cp: 500, price_note: 'she takes 3 if pushed, she is a spy', stock: 0 })
    expect(() => sellShopItem(db, { shopItemId: listShopItems(db, shop).find(i => i.part === 'reminder')!.id, playerId: player })).toThrow('for sale')
    addBoardShop(db, campaignId, shop)
    changeBoardShop(db, shop, { trade: { player_id: player, give: [{ id: mushrooms, quantity: 2, worth: 200 }], get: [{ id: secret.id, quantity: 1, worth: 9000 }], give_cp: 100, get_cp: 0 } })
    const shown = (await shownShop(db, campaignId, shop))!
    expect(shown.goods.map(g => g.name).sort()).toEqual(['Cave mushrooms', 'Lantern', 'Rope'])
    expect(shown.goods.find(g => g.name === 'Lantern')).toMatchObject({ out: true, per: '' })
    expect(shown.trade).toMatchObject({ who: { name: 'Bram' }, give: [{ name: 'Cave mushrooms', n: 2 }], get: [{ name: 'Something under the counter' }], even: false })
    const said = JSON.stringify(shown)
    for (const word of ['crown', 'guard', 'DM words', 'password', 'spy', 'herbs']) expect(said).not.toContain(word)
    changeBoardShop(db, shop, { show_name: false, trade: null })
    expect(await shownShop(db, campaignId, shop)).toMatchObject({ name: '', trade: null })
  })

  it('opens a market as its stalls', () => {
    const market = entity('Location', 'Fairday Market', { type: 'Market' })
    const stall = entity('Location', 'Bread Stall', { type: 'Shop' }, market)
    createShopItem(db, stall, { name: 'Loaf', price_cp: 2 })
    expect(shopStalls(db, market).map(s => s.id)).toEqual([stall])
    expect(addBoardShop(db, campaignId, market).map(s => s.id)).toContain(stall)
    createShopItem(db, market, { name: 'Map', price_cp: 2 })
    expect(shopStalls(db, market)).toEqual([])
    expect(isOnBoard({ secret: true, part: null, on_board: true, is_service: false, requirement: null, req_subject_id: null, req_met: null })).toBe(false)
  })
})
