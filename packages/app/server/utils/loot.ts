import type Database from 'better-sqlite3'
import { getInventoryEntries } from './inventory'
import { getCampaignDenominations, getPurse, setPurse, ShopError } from './shop'
import { serializeInventoryNotes } from '~~/types/inventory'
import type { LootMove, QuestItem } from '~~/types/loot'

interface Named { id: number, name: string, type: string, campaign_id: number }
const HOLDERS = ['Player', 'NPC']

/** Every quest item of a campaign, with the champions and people who have it on them */
export function listQuestItems(db: Database.Database, campaignId: number): QuestItem[] {
  const rows = db.prepare(`
    SELECT i.id AS item_id, i.name, i.image_url, q.id AS quest_id, q.name AS quest_name
    FROM quest_items qi
    JOIN entities i ON i.id = qi.item_id AND i.deleted_at IS NULL AND i.campaign_id = ?
    LEFT JOIN entities q ON q.id = qi.quest_id AND q.deleted_at IS NULL
    ORDER BY i.name COLLATE NOCASE
  `).all(campaignId) as Omit<QuestItem, 'holders'>[]
  const near = db.prepare(`
    SELECT DISTINCT e.id, e.name, t.name AS type
    FROM entity_relations r
    JOIN entities e ON e.id = CASE WHEN r.from_entity_id = ? THEN r.to_entity_id ELSE r.from_entity_id END AND e.deleted_at IS NULL
    JOIN entity_types t ON t.id = e.type_id AND t.name IN ('Player', 'NPC')
    WHERE ? IN (r.from_entity_id, r.to_entity_id)
    ORDER BY e.name COLLATE NOCASE
  `)
  return rows.map(r => ({
    ...r,
    holders: (near.all(r.item_id, r.item_id) as QuestItem['holders']).filter(h => getInventoryEntries(db, h.id).some(i => i.item_id === r.item_id && !i.missing)),
  }))
}

function named(db: Database.Database, id: unknown): Named | undefined {
  return db.prepare('SELECT e.id, e.name, t.name AS type, e.campaign_id FROM entities e JOIN entity_types t ON t.id = e.type_id WHERE e.id = ? AND e.deleted_at IS NULL').get(Number(id)) as Named | undefined
}

/** on = a quest item, with its quest or without one yet */
export function markQuestItem(db: Database.Database, itemId: number, on: boolean, questId: number | null) {
  const item = named(db, itemId)
  if (item?.type !== 'Item') throw new ShopError(404, 'Item not found')
  if (!on) {
    db.prepare('DELETE FROM quest_items WHERE item_id = ?').run(itemId)
    return
  }
  const quest = questId ? named(db, questId) : null
  if (questId && (quest?.type !== 'Quest' || quest.campaign_id !== item.campaign_id)) throw new ShopError(400, 'Quest not found')
  db.prepare('INSERT INTO quest_items (item_id, quest_id) VALUES (?, ?) ON CONFLICT(item_id) DO UPDATE SET quest_id = excluded.quest_id').run(itemId, quest?.id ?? null)
}

const whole = (n: unknown) => Math.max(0, Math.floor(Number(n) || 0))

/** Changes how many of a thing someone has; returns how many really moved */
function change(db: Database.Database, who: number, itemId: number, by: number): number {
  // What was stolen or lost is not on them, so it can't be taken or added to
  const mine = getInventoryEntries(db, who).find(i => i.item_id === itemId && !i.missing)
  if (!mine) {
    if (by <= 0) return 0
    db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type, notes) VALUES (?, ?, ?, ?)')
      .run(who, itemId, 'carries', serializeInventoryNotes({ quantity: by, equipped: false, text: null }))
    return by
  }
  const next = mine.quantity + by
  if (next > 0) db.prepare('UPDATE entity_relations SET notes = ? WHERE id = ?').run(serializeInventoryNotes({ ...mine, quantity: next }), mine.relation_id)
  else db.prepare('DELETE FROM entity_relations WHERE id = ?').run(mine.relation_id)
  return next > 0 ? Math.abs(by) : mine.quantity
}

/** Moves items and coins between champions and people. Answers with what really moved. */
export function moveLoot(db: Database.Database, moves: LootMove[]): LootMove[] {
  return db.transaction(() => moves.map((move) => {
    const ends = [move.from, move.to].filter(id => id !== null && id !== undefined).map((id) => {
      const e = named(db, id)
      if (!e || !HOLDERS.includes(e.type)) throw new ShopError(404, 'No such champion or person')
      return e
    })
    if (!ends.length || new Set(ends.map(e => e.campaign_id)).size > 1 || (ends.length === 2 && ends[0]!.id === ends[1]!.id)) throw new ShopError(400, 'Needs someone to give it to')
    const campaignId = ends[0]!.campaign_id
    const from = move.from ?? null
    const to = move.to ?? null

    const items: NonNullable<LootMove['items']> = []
    for (const wanted of move.items ?? []) {
      const item = named(db, wanted.item_id)
      if (item?.type !== 'Item' || item.campaign_id !== campaignId) throw new ShopError(404, 'Item not found')
      let n = whole(wanted.quantity)
      if (from !== null) {
        const has = getInventoryEntries(db, from).find(i => i.item_id === item.id && !i.missing)?.quantity ?? 0
        n = Math.min(n, has)
      }
      if (!n) continue
      if (from !== null && !move.copy) change(db, from, item.id, -n)
      if (to !== null) change(db, to, item.id, n)
      items.push({ item_id: item.id, quantity: n })
    }

    const denoms = getCampaignDenominations(db, campaignId)
    const theirs = from === null ? null : getPurse(db, from, denoms)
    const mine = to === null ? null : getPurse(db, to, denoms)
    const coins: NonNullable<LootMove['coins']> = {}
    for (const d of denoms) {
      const n = Math.min(whole(move.coins?.[d.code]), theirs ? theirs[d.code] ?? 0 : Infinity)
      if (!n) continue
      coins[d.code] = n
      if (theirs) theirs[d.code] = (theirs[d.code] ?? 0) - n
      if (mine) mine[d.code] = (mine[d.code] ?? 0) + n
    }
    if (Object.keys(coins).length) {
      if (from !== null && !move.copy) setPurse(db, from, theirs!)
      if (to !== null) setPurse(db, to, mine!)
    }
    return { from, to, items, coins, ...(move.copy ? { copy: true } : {}) }
  }))()
}
