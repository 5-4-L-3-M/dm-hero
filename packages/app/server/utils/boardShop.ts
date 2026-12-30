import type Database from 'better-sqlite3'
import type { BoardShop, ShownShop, ShownThing } from '../../types/player-board'
import { formatCoins, sortDenominations } from '../../types/coins'
import { firstName } from '../../types/names'
import { iconTint } from '../../types/shopIcons'
import { isOnBoard, tradeBalance, type TradeDraft } from '../../types/shop'
import { loadIconSet, shownIcon } from './gameIcons'
import { priceAdjustment } from './reputation'
import { getCampaignDenominations, getShopItem, listShopItems, shopStalls } from './shop'

/** Shops on the player board: what's for sale, and the trade on the counter, as players may see it */
type Body = Record<string, unknown>
const fail = (statusCode: number, message: string) => createError({ statusCode, message })
const parse = <T>(raw: string | null | undefined): T | null => {
  try {
    return raw ? JSON.parse(raw) as T : null
  }
  catch {
    return null
  }
}
/** How long the last word on a trade, and a sale, stay up */
const LAST_WORD = 5000

export function boardShops(db: Database.Database, campaignId: number): BoardShop[] {
  return (db.prepare(`
    SELECT s.location_id AS id, e.name, e.image_url AS image, s.show_name FROM player_board_shops s JOIN entities e ON e.id = s.location_id AND e.deleted_at IS NULL
    WHERE s.campaign_id = ? ORDER BY s.sort_order, s.location_id`).all(campaignId) as (Omit<BoardShop, 'show_name'> & { show_name: number })[]).map(s => ({ ...s, show_name: !!s.show_name }))
}
/** Places with something to sell that aren't beside the boards yet; a market stands for its stalls */
export function shopsToAdd(db: Database.Database, campaignId: number, q: string) {
  return db.prepare(`
    SELECT DISTINCT e.id, e.name, e.image_url AS image FROM entities e
    JOIN entities s ON (s.id = e.id OR s.parent_entity_id = e.id) AND s.deleted_at IS NULL AND s.id NOT IN (SELECT location_id FROM player_board_shops)
    JOIN shop_items i ON i.location_id = s.id AND i.secret = 0 AND i.part IS NULL
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'Location'
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL AND e.archived_at IS NULL AND e.name LIKE ? AND e.id NOT IN (SELECT location_id FROM player_board_shops) AND (s.id = e.id OR json_extract(e.metadata, '$.type') LIKE '%market%')
    ORDER BY e.name COLLATE NOCASE LIMIT 100`).all(campaignId, `%${q.replace(/[%_]/g, '')}%`)
}
export function addBoardShop(db: Database.Database, campaignId: number, locationId: unknown) {
  const place = db.prepare('SELECT e.id FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = \'Location\' WHERE e.id = ? AND e.campaign_id = ? AND e.deleted_at IS NULL').get(Number(locationId), campaignId)
  if (!place) throw fail(404, 'Shop not found')
  const add = db.prepare('INSERT OR IGNORE INTO player_board_shops (campaign_id, location_id, sort_order) VALUES (?, ?, (SELECT COALESCE(MAX(sort_order), -1) + 1 FROM player_board_shops WHERE campaign_id = ?))')
  // A market brings all its stalls
  const stalls = shopStalls(db, Number(locationId))
  for (const id of stalls.length ? stalls.map(s => s.id) : [Number(locationId)]) add.run(campaignId, id, campaignId)
  return boardShops(db, campaignId)
}
export function removeBoardShop(db: Database.Database, id: unknown) {
  db.prepare('DELETE FROM player_board_live WHERE kind = \'shop\' AND board_id = ?').run(Number(id))
  db.prepare('DELETE FROM player_board_shops WHERE location_id = ?').run(Number(id))
  return { ok: true }
}
/** { show_name }, { trade } (null = nothing on the counter), { said: { shop_item_id, player_id, count, paid } } */
export function changeBoardShop(db: Database.Database, id: unknown, body: Body) {
  if (!db.prepare('SELECT 1 FROM player_board_shops WHERE location_id = ?').get(Number(id))) throw fail(404, 'That shop isn\'t on the board')
  const set = (column: string, value: unknown) => db.prepare(`UPDATE player_board_shops SET ${column} = ? WHERE location_id = ?`).run(value, Number(id))
  if ('show_name' in body) set('show_name', body.show_name ? 1 : 0)
  if ('trade' in body) set('trade', body.trade ? JSON.stringify({ ...(body.trade as object), at: Date.now() }) : null)
  if ('said' in body) set('said', body.said ? JSON.stringify({ ...(body.said as object), at: Date.now() }) : null)
  return { ok: true }
}

const list = (x: unknown) => (Array.isArray(x) ? x as TradeDraft['give'] : [])
const num = (x: unknown) => Math.max(0, Math.round(Number(x) || 0))

export async function shownShop(db: Database.Database, campaignId: number, locationId: number): Promise<ShownShop | null> {
  const row = db.prepare(`
    SELECT s.show_name, s.trade, s.said, e.name FROM player_board_shops s JOIN entities e ON e.id = s.location_id AND e.deleted_at IS NULL
    WHERE s.location_id = ? AND s.campaign_id = ?`).get(locationId, campaignId) as { show_name: number, trade: string | null, said: string | null, name: string } | undefined
  if (!row) return null
  const { icons } = await loadIconSet()
  const denoms = getCampaignDenominations(db, campaignId)
  const main = sortDenominations(denoms).findIndex(d => d.isDefault)
  // "1 gp 5 sp" as coins: 0 = worth more than the main one, 1 = the main one, 2 and 3 = below it
  const coins = (cp: number) => [...formatCoins(cp, denoms).matchAll(/(\S+) (\S+)/g)].map((m) => {
    const at = sortDenominations(denoms).findIndex(d => d.code.toLowerCase() === m[2]!.toLowerCase()) - Math.max(0, main)
    return { n: m[1]!, code: m[2]!, kind: Math.max(0, Math.min(3, at + 1)) }
  })
  const art = (icon: string, image: string | null) => ({ image: image ? `/uploads/${image}` : null, icon: icons[icon] ?? '', tint: iconTint(icon) })
  const { pct } = priceAdjustment(db, campaignId, locationId)
  const goods = listShopItems(db, locationId).filter(isOnBoard).map(i => ({
    id: i.id, name: i.name, ...art(i.icon_shown, i.icon ? null : i.item_image),
    price: i.price_cp === null ? null : coins(Math.max(0, Math.round(i.price_cp * (1 + pct / 100)))),
    // "per night" belongs to the price; anything longer may be the DM's own words
    per: /^(?:per|a|an|each|pro|je)\b[\p{L} ]{0,18}$/iu.test(i.price_note ?? '') ? i.price_note! : '',
    out: i.stock === 0,
  }))

  const face = db.prepare('SELECT e.name, e.image_url AS image FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = \'Player\' WHERE e.id = ? AND e.campaign_id = ?')
  const who = (id: unknown) => {
    const p = face.get(Number(id), campaignId) as { name: string, image: string | null } | undefined
    return p ? { name: firstName(p.name), image: p.image ? `/uploads/${p.image}` : null } : null
  }
  /** Something from under the counter stays a secret even while it's on it */
  const ware = (id: unknown) => {
    const i = getShopItem(db, Number(id))
    if (!i || i.location_id !== locationId || i.part) return null
    return i.secret ? { name: 'Something under the counter', image: null, icon: icons['cloak-dagger'] ?? icons['swap-bag'] ?? '', tint: '#8d7bb0' } : { name: i.name, ...art(i.icon_shown, i.icon ? null : i.item_image) }
  }
  const thing = (id: unknown) => {
    const i = db.prepare('SELECT e.name, e.image_url AS image FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name = \'Item\' WHERE e.id = ? AND e.campaign_id = ?').get(Number(id), campaignId) as { name: string, image: string | null } | undefined
    return i ? { name: i.name, ...art(shownIcon(null, i.name, null), i.image) } : null
  }
  const side = (lines: unknown, of: (id: unknown) => Omit<ShownThing, 'n' | 'worth'> | null): ShownThing[] => list(lines).flatMap((l) => {
    const it = of(l.id)
    return it ? [{ ...it, n: Math.max(1, num(l.quantity)), worth: l.worth === null ? null : coins(num(l.worth)) }] : []
  })
  const worth = (lines: unknown, cp: unknown) => list(lines).reduce((sum, l) => sum + num(l.worth), 0) + num(cp)

  const draft = parse<TradeDraft & { at: number }>(row.trade)
  const trader = draft && !(draft.done && Date.now() - draft.at > LAST_WORD) ? who(draft.player_id) : null
  const [give, get] = [worth(draft?.give, draft?.give_cp), worth(draft?.get, draft?.get_cp)]
  const said = parse<{ shop_item_id: number, player_id: number, count: number, paid: number, at: number }>(row.said)
  const sold = said && Date.now() - said.at < LAST_WORD ? { who: who(said.player_id), what: ware(said.shop_item_id) } : null
  return {
    id: locationId,
    name: row.show_name ? row.name : '',
    goods,
    trade: draft && trader
      ? {
          who: trader, done: draft.done ?? null,
          give: side(draft.give, thing), get: side(draft.get, ware),
          give_coins: num(draft.give_cp) ? coins(num(draft.give_cp)) : null, get_coins: num(draft.get_cp) ? coins(num(draft.get_cp)) : null,
          give_worth: coins(give), get_worth: coins(get),
          // Where the scale stands: 0 = all theirs, 100 = all the shop's
          tip: give + get ? Math.round((give / (give + get)) * 100) : 50, even: tradeBalance(give, get).even,
        }
      : null,
    sold: sold?.who && sold.what ? { who: sold.who, what: sold.what.name, n: Math.max(1, num(said!.count)), paid: num(said!.paid) ? coins(num(said!.paid)) : null } : null,
  }
}
