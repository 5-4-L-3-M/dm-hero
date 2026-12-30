import type Database from 'better-sqlite3'
import { payFromPurse } from '../../types/coins'
import { ensureItemEntity, getCampaignDenominations, getEntityCampaignId, getPurse, getShopItem, intoBag, ontoShelf, outOfBag, payout, sellOffers, setPurse, ShopError } from './shop'

/** Things and coins both ways across the counter, all of it or nothing */
export interface Barter {
  locationId: number
  playerId: number
  give?: { relation_id: number, quantity?: number, /** One's worth, for a thing that has no value yet */ worth_cp?: number | null }[]
  get?: { shop_item_id: number, quantity?: number }[]
  /** Coins on top (base coin): from the champion, and from the shop */
  give_cp?: number
  get_cp?: number
}

type Row = Record<string, unknown> & { id: number }
type Change = { table: 'entity_relations' | 'shop_items', before: Row | null, after: Row | null }
interface Kept { changes: Change[], playerId: number, before: Record<string, number>, after: Record<string, number> }
/** The last trades, so they can be taken back */
const kept = new Map<string, Kept>()

const whole = (n: unknown) => Math.max(1, Math.floor(Number(n) || 1))
const coin = (n: unknown) => {
  const cp = Math.round(Number(n ?? 0))
  if (!Number.isFinite(cp) || cp < 0) throw new ShopError(400, 'Coins must be 0 or more')
  return cp
}
/** The same thing twice counts as one line */
function lines<T extends { quantity?: number }>(list: T[] | undefined, key: keyof T): (T & { quantity: number })[] {
  const out = new Map<unknown, T & { quantity: number }>()
  for (const l of Array.isArray(list) ? list : []) out.set(l[key], { ...l, quantity: whole(l.quantity) + (out.get(l[key])?.quantity ?? 0) })
  return [...out.values()]
}

export function barter(db: Database.Database, b: Barter) {
  const [locationId, playerId] = [Number(b.locationId), Number(b.playerId)]
  const look = () => ({
    entity_relations: new Map((db.prepare('SELECT * FROM entity_relations WHERE ? IN (from_entity_id, to_entity_id)').all(playerId) as Row[]).map(r => [r.id, r])),
    shop_items: new Map((db.prepare('SELECT id, location_id, stock FROM shop_items WHERE location_id = ?').all(locationId) as Row[]).map(r => [r.id, r])),
  })
  return db.transaction(() => {
    const { offers } = sellOffers(db, locationId, playerId)
    const campaignId = getEntityCampaignId(db, locationId)!
    const denoms = getCampaignDenominations(db, campaignId)
    const [give, get, giveCp, getCp] = [lines(b.give, 'relation_id'), lines(b.get, 'shop_item_id'), coin(b.give_cp), coin(b.get_cp)]
    if (!give.length && !get.length) throw new ShopError(400, 'Nothing on the counter')
    const was = look()
    const before = getPurse(db, playerId, denoms)

    // Look at everything first, so a trade that can't happen says why
    const goods = get.map((g) => {
      const row = getShopItem(db, Number(g.shop_item_id))
      if (!row || row.location_id !== locationId || row.part) throw new ShopError(404, 'That isn\'t for sale here')
      if (row.stock !== null && row.stock < g.quantity) throw new ShopError(409, `Not enough in stock: ${row.name}`)
      return { row, quantity: g.quantity }
    })
    const things = give.map((g) => {
      const offer = offers.find(o => o.relation_id === Number(g.relation_id))
      if (!offer) throw new ShopError(404, 'That item isn\'t in their inventory')
      if (offer.quantity < g.quantity) throw new ShopError(409, `They don't have that many: ${offer.name}`)
      return { offer, quantity: g.quantity, worth: offer.value_cp ?? (g.worth_cp ? coin(g.worth_cp) : null) }
    })

    let purse = before
    if (giveCp) {
      const after = payFromPurse(purse, giveCp, denoms)
      if (!after) throw new ShopError(409, 'Not enough coin')
      purse = after
    }
    if (getCp) {
      purse = { ...purse }
      for (const [code, n] of Object.entries(payout(getCp, denoms))) purse[code] = (purse[code] ?? 0) + n
    }
    if (giveCp || getCp) setPurse(db, playerId, purse)

    for (const t of things) {
      outOfBag(db, playerId, t.offer.relation_id, t.quantity)
      ontoShelf(db, locationId, { item_id: t.offer.item_id, name: t.offer.name, value_cp: t.worth }, t.quantity)
    }
    for (const { row, quantity } of goods) {
      if (row.stock !== null) db.prepare('UPDATE shop_items SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(quantity, row.id)
      // A night's lodging is paid for, not carried off
      if (!row.is_service) intoBag(db, playerId, ensureItemEntity(db, row, campaignId, denoms), quantity)
    }

    const now = look()
    const changes: Change[] = (['shop_items', 'entity_relations'] as const).flatMap(table =>
      [...new Set([...was[table].keys(), ...now[table].keys()])].map(id => ({ table, before: was[table].get(id) ?? null, after: now[table].get(id) ?? null })).filter(c => JSON.stringify(c.before) !== JSON.stringify(c.after)))
    const id = crypto.randomUUID()
    kept.set(id, { changes, playerId, before, after: purse })
    if (kept.size > 20) kept.delete(kept.keys().next().value!)
    return { id, purse }
  })()
}

export function undoBarter(db: Database.Database, id: string) {
  const back = kept.get(id)
  if (!back) throw new ShopError(404, 'That trade can\'t be taken back any more')
  db.transaction(() => {
    for (const { table, after, before } of back.changes) {
      const now = db.prepare(`SELECT ${table === 'shop_items' ? 'id, location_id, stock' : '*'} FROM ${table} WHERE id = ?`).get((after ?? before)!.id) as Row | undefined
      if (JSON.stringify(now ?? null) !== JSON.stringify(after)) throw new ShopError(409, 'Something in that trade has changed since')
    }
    for (const { table, after, before } of back.changes) {
      if (!before) db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(after!.id)
      else if (!after) db.prepare(`INSERT INTO ${table} (${Object.keys(before).join(', ')}) VALUES (${Object.keys(before).map(() => '?').join(', ')})`).run(...Object.values(before))
      else if (table === 'shop_items') db.prepare('UPDATE shop_items SET stock = ? WHERE id = ?').run(before.stock, before.id)
      else db.prepare('UPDATE entity_relations SET notes = ? WHERE id = ?').run(before.notes, before.id)
    }
    const denoms = getCampaignDenominations(db, getEntityCampaignId(db, back.playerId)!)
    const purse = getPurse(db, back.playerId, denoms)
    setPurse(db, back.playerId, Object.fromEntries(Object.keys(purse).map(c => [c, Math.max(0, purse[c]! + (back.before[c] ?? 0) - (back.after[c] ?? 0))])))
  })()
  kept.delete(id)
  return { ok: true }
}
