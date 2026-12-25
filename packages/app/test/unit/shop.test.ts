import { describe, it, expect, beforeAll } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import { bestUnit, DEFAULT_DENOMINATIONS as D, coinParts, formatCoins, haggleStep, parseCoins, payFromPurse, purseTotal } from '../../types/coins'
import { guessService, isShopLocationType } from '../../types/shop'
import { buyFromPlayer, createShopItem, getPurse, listShopItems, orderShopItems, sellOffers, ShopError, sellShopItem, setPurse, updateShopItem } from '../../server/utils/shop'
import { getPlayerInventory } from '../../server/utils/inventory'

describe('coins', () => {
  it('formats prices in gold and below', () => {
    expect(formatCoins(11300, D)).toBe('113 gp')
    expect(formatCoins(150, D)).toBe('1 gp 5 sp')
    expect(formatCoins(6, D)).toBe('6 cp')
    expect(bestUnit(150, D)).toEqual({ code: 'SP', amount: 15 })
    expect(bestUnit(2300, D)).toEqual({ code: 'GP', amount: 23 })
  })

  it('pays small coins first and gives change', () => {
    expect(payFromPurse({ GP: 2, SP: 0, CP: 0, PP: 0 }, 150, D)).toEqual({ PP: 0, GP: 0, SP: 5, CP: 0 })
    expect(payFromPurse({ GP: 0, SP: 3, CP: 0, PP: 0 }, 25, D)).toEqual({ PP: 0, GP: 0, SP: 0, CP: 5 })
    expect(payFromPurse({ PP: 1, GP: 0, SP: 0, CP: 0 }, 150, D)).toEqual({ PP: 0, GP: 8, SP: 5, CP: 0 })
    expect(payFromPurse({ GP: 1 }, 150, D)).toBeNull()
  })

  it('reads a typed price, haggles in round steps and finds coins in words', () => {
    expect(parseCoins('45', 'GP', D)).toBe(4500)
    expect(parseCoins('4 gp 5 sp', 'GP', D)).toBe(450)
    expect(parseCoins('1,200 gp', 'GP', D)).toBe(120000)
    expect(parseCoins('2.5', 'SP', D)).toBe(25)
    expect(parseCoins('a promise', 'GP', D)).toBeNull()
    expect([5000, 500, 7, 200000, 55000].map(haggleStep)).toEqual([500, 50, 1, 10000, 5000])
    expect(coinParts('1 cp to 5 sp a head', D)).toEqual([{ text: '1 cp', code: 'CP' }, { text: ' to ', code: null }, { text: '5 sp', code: 'SP' }, { text: ' a head', code: null }])
    expect(coinParts('double fare', D)).toEqual([{ text: 'double fare', code: null }])
  })

  it('tells services from things', () => {
    expect(guessService({ price_cp: null, price_note: 'ask quietly' })).toBe(true)
    expect(guessService({ price_cp: 50, price_note: 'per night' })).toBe(true)
    expect(guessService({ price_cp: 20, price_note: 'a sheet' })).toBe(false)
  })

  it('treats shops, taverns and inns as places that sell', () => {
    expect(isShopLocationType('Shop')).toBe(true)
    expect(isShopLocationType('Tavern & Inn')).toBe(true)
    expect(isShopLocationType('Institution')).toBe(false)
  })
})

describe('selling from a shop', () => {
  let db: Database.Database
  let shopId: number
  let playerId: number
  let campaignId: number

  beforeAll(() => {
    db = getTestDb()
    const typeId = (name: string) => (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(name) as { id: number }).id
    campaignId = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Shop Test').lastInsertRowid)
    for (const [code, rate, isDefault] of [['CP', 1, 0], ['SP', 10, 0], ['GP', 100, 1], ['PP', 1000, 0]] as const) {
      db.prepare('INSERT INTO currencies (campaign_id, code, name, symbol, exchange_rate, is_default) VALUES (?, ?, ?, ?, ?, ?)')
        .run(campaignId, code, code, code, rate, isDefault)
    }
    const entity = (type: string, name: string) => Number(
      db.prepare('INSERT INTO entities (type_id, campaign_id, name) VALUES (?, ?, ?)').run(typeId(type), campaignId, name).lastInsertRowid,
    )
    shopId = entity('Location', 'Foxglove & Fennel')
    playerId = entity('Player', 'Lyra')
    setPurse(db, playerId, { GP: 200, SP: 0, CP: 0, PP: 0 })
  })

  it('takes only the money for a service, and keeps the dragged order', () => {
    const lodge = createShopItem(db, shopId, { name: 'Bed for the night', price_cp: 100, price_note: 'per night' })
    const cup = createShopItem(db, shopId, { name: 'Tin cup', price_cp: 5 })
    expect([lodge.is_service, lodge.service]).toEqual([true, null])
    expect(updateShopItem(db, cup.id, { service: true }).is_service).toBe(true)
    const before = getPlayerInventory(db, playerId).items.length
    const paid = sellShopItem(db, { shopItemId: lodge.id, playerId, toBag: false })
    expect([paid.item_id, paid.paid_cp]).toEqual([null, 100])
    expect(getPlayerInventory(db, playerId).items.length).toBe(before)
    orderShopItems(db, shopId, [cup.id])
    expect(listShopItems(db, shopId).map(i => i.id)).toEqual([cup.id, lodge.id])
    db.prepare('DELETE FROM shop_items').run()
    setPurse(db, playerId, { GP: 200, SP: 0, CP: 0, PP: 0 })
  })

  it('charges the purse, adds to inventory and lowers stock', () => {
    const potion = createShopItem(db, shopId, { name: 'Potion of healing', price_cp: 7500, weight: 0.5, stock: 3, category: 'common' })
    const sale = sellShopItem(db, { shopItemId: potion.id, playerId, quantity: 2 })
    expect(sale.paid_cp).toBe(15000)
    expect(sale.stock).toBe(1)
    expect(purseTotal(getPurse(db, playerId, D), D)).toBe(5000)

    // custom row became an Item, and buying again raises the count
    sellShopItem(db, { shopItemId: potion.id, playerId, quantity: 1, charge: false })
    const inv = getPlayerInventory(db, playerId)
    expect(inv.items).toHaveLength(1)
    expect(inv.items[0]).toMatchObject({ name: 'Potion of healing', quantity: 3, weight: 0.5 })
  })

  it('refuses when the purse or stock is short', () => {
    const tea = createShopItem(db, shopId, { name: 'Calming tea', price_cp: 6000, stock: 1 })
    expect(() => sellShopItem(db, { shopItemId: tea.id, playerId })).toThrow(ShopError)
    expect(() => sellShopItem(db, { shopItemId: tea.id, playerId, quantity: 2, charge: false })).toThrow('Not enough in stock')
    expect(purseTotal(getPurse(db, playerId, D), D)).toBe(5000)
  })

  it('keeps black-market stock apart and checks a reputation lock', () => {
    const typeId = (name: string) => (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(name) as { id: number }).id
    const guild = Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name) VALUES (?, ?, ?)').run(typeId('Faction'), campaignId, 'Thieves Guild').lastInsertRowid)
    const lockpicks = createShopItem(db, shopId, { name: 'Masterwork lockpicks', price_cp: 5000, secret: true, requirement: 'Knows the password', req_subject_id: guild, req_tier: 'liked' })
    let row = listShopItems(db, shopId).find(i => i.id === lockpicks.id)!
    expect(row).toMatchObject({ secret: true, requirement: 'Knows the password', req_subject_name: 'Thieves Guild', req_tier: 'liked', req_met: false })
    db.prepare('INSERT INTO rep_events (campaign_id, subject_id, player_id, kind, delta) VALUES (?, ?, ?, ?, ?)').run(campaignId, guild, playerId, 'rep', 5)
    row = listShopItems(db, shopId).find(i => i.id === lockpicks.id)!
    expect(row.req_met).toBe(true)
    updateShopItem(db, lockpicks.id, { secret: false, req_subject_id: null })
    expect(listShopItems(db, shopId).find(i => i.id === lockpicks.id)).toMatchObject({ secret: false, req_met: null })
  })

  it('buys loot from a character for half its value and shelves it', () => {
    const typeId = (name: string) => (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(name) as { id: number }).id
    const gp = db.prepare('SELECT id FROM currencies WHERE campaign_id = ? AND code = ?').get(campaignId, 'GP') as { id: number }
    const ruby = Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES (?, ?, ?, ?)').run(typeId('Item'), campaignId, 'Ruby', JSON.stringify({ value: 50, currency_id: gp.id })).lastInsertRowid)
    db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type, notes) VALUES (?, ?, ?, ?)').run(playerId, ruby, 'owns', JSON.stringify({ quantity: 2 }))
    const before = purseTotal(getPurse(db, playerId, D), D)
    const offer = sellOffers(db, shopId, playerId).offers.find(o => o.item_id === ruby)!
    expect(offer).toMatchObject({ value_cp: 5000, offer_cp: 2500, quantity: 2 })
    const r = buyFromPlayer(db, { locationId: shopId, playerId, relationId: offer.relation_id })
    expect(r.paid_cp).toBe(2500)
    expect(purseTotal(getPurse(db, playerId, D), D)).toBe(before + 2500)
    expect(sellOffers(db, shopId, playerId).offers.find(o => o.item_id === ruby)!.quantity).toBe(1)
    expect(listShopItems(db, shopId).find(i => i.item_id === ruby)).toMatchObject({ name: 'Ruby', stock: 1, price_cp: 5000 })
    buyFromPlayer(db, { locationId: shopId, playerId, relationId: offer.relation_id, priceEachCp: 3000 })
    expect(sellOffers(db, shopId, playerId).offers.find(o => o.item_id === ruby)).toBeUndefined()
    expect(listShopItems(db, shopId).find(i => i.item_id === ruby)!.stock).toBe(2)
  })
})
