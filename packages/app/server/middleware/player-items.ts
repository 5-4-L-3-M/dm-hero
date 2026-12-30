import { getDb } from '../utils/db'
import { giveItem } from '../utils/inventory'
import { BONUS_KEYS, cleanBonuses } from '../../types/item-bonus'
import { ITEM_KIND_LOOKS, type ItemKind } from '../../types/item-kinds'

/**
 * Small moves from a champion's bag:
 * POST  /api/players/:id/give { relationId, to, quantity? }  → hands an item (or a few of it) to another champion; an NPC can give theirs too
 * PATCH /api/items/:id/kind { kind }  → what sort of thing it is, nothing else on the item changes
 * PATCH /api/items/:id/armor { armor_class }  → its own AC number (12 for a body armor, 1 or 2 for what goes on top); null = read it from the text again
 * PATCH /api/items/:id/bonuses { bonuses }  → what it adds while it's equipped: [{ key: 'str', n: 19, set: true }, { key: 'saves', n: 1 }]; null = read it from the text again, [] = nothing
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0]!
  const give = event.method === 'POST' && path.match(/^\/api\/players\/(\d+)\/give$/)
  const kind = event.method === 'PATCH' && path.match(/^\/api\/items\/(\d+)\/kind$/)
  const armor = event.method === 'PATCH' && path.match(/^\/api\/items\/(\d+)\/armor$/)
  const bonus = event.method === 'PATCH' && path.match(/^\/api\/items\/(\d+)\/bonuses$/)
  if (!give && !kind && !armor && !bonus) return
  const db = getDb()

  if (give) {
    const body = await readBody<{ relationId: number, to: number, quantity?: number }>(event)
    const from = Number(give[1])
    const to = Number(body?.to)
    // Someone of the same campaign gives it, a champion gets it
    const both = db.prepare(`
      SELECT COUNT(*) AS n FROM entities e JOIN entity_types t ON t.id = e.type_id AND t.name IN ('Player', 'NPC')
      WHERE e.id IN (?, ?) AND e.deleted_at IS NULL AND e.campaign_id = (SELECT campaign_id FROM entities WHERE id = ?)
        AND (e.id = ? OR t.name = 'Player')
    `).get(from, to, from, from) as { n: number }
    if (both.n !== 2 || !giveItem(db, from, Number(body.relationId), to, body.quantity)) {
      throw createError({ statusCode: 404, message: 'No such item or champion' })
    }
    return { ok: true }
  }

  if (armor) {
    const { armor_class: ac } = await readBody<{ armor_class: number | null }>(event)
    if (ac !== null && (!Number.isInteger(ac) || ac < 0 || ac > 30)) throw createError({ statusCode: 400, message: 'armor_class must be 0 to 30, or null' })
    const saved = db.prepare(`
      UPDATE entities SET metadata = ${ac === null ? 'json_remove(COALESCE(metadata, \'{}\'), \'$.armor_class\')' : 'json_set(COALESCE(metadata, \'{}\'), \'$.armor_class\', CAST(? AS INTEGER))'}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND deleted_at IS NULL AND type_id = (SELECT id FROM entity_types WHERE name = 'Item')
    `).run(...(ac === null ? [] : [ac]), Number(armor[1]))
    if (!saved.changes) throw createError({ statusCode: 404, message: 'Item not found' })
    return { ok: true, armor_class: ac }
  }

  if (bonus) {
    const { bonuses: typed } = await readBody<{ bonuses: unknown }>(event)
    const bonuses = typed === null ? null : cleanBonuses(typed)
    if (typed !== null && bonuses?.length !== (typed as unknown[])?.length) throw createError({ statusCode: 400, message: `bonuses must be null or a list of { key, n, set? }; keys: ${BONUS_KEYS.join(', ')}` })
    const saved = db.prepare(`
      UPDATE entities SET metadata = ${bonuses ? 'json_set(COALESCE(metadata, \'{}\'), \'$.bonuses\', json(?))' : 'json_remove(COALESCE(metadata, \'{}\'), \'$.bonuses\')'}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND deleted_at IS NULL AND type_id = (SELECT id FROM entity_types WHERE name = 'Item')
    `).run(...(bonuses ? [JSON.stringify(bonuses)] : []), Number(bonus[1]))
    if (!saved.changes) throw createError({ statusCode: 404, message: 'Item not found' })
    return { ok: true, bonuses }
  }

  const body = await readBody<{ kind: ItemKind }>(event)
  const look = Object.hasOwn(ITEM_KIND_LOOKS, body?.kind) ? ITEM_KIND_LOOKS[body.kind] : null
  if (!look) throw createError({ statusCode: 400, message: 'Unknown kind' })
  const done = db.prepare(`
    UPDATE entities SET metadata = json_set(COALESCE(metadata, '{}'), '$.type', ?), updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND deleted_at IS NULL AND type_id = (SELECT id FROM entity_types WHERE name = 'Item')
  `).run(look.type, Number((kind as RegExpMatchArray)[1]))
  if (!done.changes) throw createError({ statusCode: 404, message: 'Item not found' })
  return { ok: true, type: look.type }
})
