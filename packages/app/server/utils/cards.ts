import type Database from 'better-sqlite3'
import { MAX_CARD_LINE, addLine, cardFromDescription, cardsFromScene, cleanSlots, playFromDescription, type CardData, type CardLines, type CardSlot, type NotYet } from '../../types/cards'

/** A small per-campaign list or setting, kept as JSON */
export function getOption(db: Database.Database, campaignId: number, key: string): unknown {
  const row = db.prepare('SELECT value FROM campaign_options WHERE campaign_id = ? AND key = ?').get(campaignId, key) as { value: string } | undefined
  return row ? parse(row.value) : undefined
}
export function setOption(db: Database.Database, campaignId: number, key: string, value: unknown) {
  db.prepare('INSERT INTO campaign_options (campaign_id, key, value) VALUES (?, ?, ?) ON CONFLICT(campaign_id, key) DO UPDATE SET value = excluded.value').run(campaignId, key, JSON.stringify(value))
}
export function parse(json: string | null | undefined): unknown {
  try {
    return json ? JSON.parse(json) : undefined
  }
  catch {
    return undefined
  }
}

export const getSlots = (db: Database.Database, campaignId: number): CardSlot[] => cleanSlots(getOption(db, campaignId, 'card_slots'))

function ownLines(db: Database.Database, entityId: number): CardLines {
  const row = db.prepare('SELECT lines FROM entity_cards WHERE entity_id = ?').get(entityId) as { lines: string } | undefined
  return (parse(row?.lines) ?? {}) as CardLines
}

export function getNotYet(db: Database.Database, campaignId: number): NotYet[] {
  return db.prepare(`
    SELECT n.id, n.entity_id, e.name AS entity_name, t.name AS entity_type, n.text
    FROM not_yet n JOIN entities e ON e.id = n.entity_id AND e.deleted_at IS NULL JOIN entity_types t ON t.id = e.type_id
    WHERE e.campaign_id = ? ORDER BY e.name COLLATE NOCASE, n.id
  `).all(campaignId) as NotYet[]
}

/** Every card in the campaign. "Look: ..." written in a description counts until the card is edited. */
export function getCards(db: Database.Database, campaignId: number): CardData {
  const slots = getSlots(db, campaignId)
  const rows = db.prepare(`
    SELECT e.id, e.description, c.lines FROM entities e
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'NPC' LEFT JOIN entity_cards c ON c.entity_id = e.id
    WHERE e.campaign_id = ? AND e.deleted_at IS NULL
  `).all(campaignId) as Array<{ id: number, description: string | null, lines: string | null }>
  const cards: CardData['cards'] = {}
  const plays: CardData['plays'] = {}
  for (const r of rows) {
    const lines = { ...cardFromDescription(r.description, slots).lines, ...(parse(r.lines) ?? {}) as CardLines }
    if (Object.values(lines).some(Boolean)) cards[r.id] = lines
    else {
      const play = playFromDescription(r.description)
      if (play) plays[r.id] = play
    }
  }
  return { slots, cards, plays, notYet: getNotYet(db, campaignId) }
}

/**
 * Change some lines of a card. The first edit moves lines written in the
 * description onto the card, so there's one copy from then on.
 */
export function saveCard(db: Database.Database, entity: { id: number, campaign_id: number }, changes: CardLines): CardLines {
  const slots = getSlots(db, entity.campaign_id)
  return db.transaction(() => {
    const row = db.prepare('SELECT description FROM entities WHERE id = ?').get(entity.id) as { description: string | null }
    const written = cardFromDescription(row.description, slots)
    const lines = { ...written.lines, ...ownLines(db, entity.id) }
    for (const s of slots) if (typeof changes[s.key] === 'string') lines[s.key] = changes[s.key]!.trim().slice(0, MAX_CARD_LINE)
    db.prepare('INSERT INTO entity_cards (entity_id, lines) VALUES (?, ?) ON CONFLICT(entity_id) DO UPDATE SET lines = excluded.lines, updated_at = CURRENT_TIMESTAMP').run(entity.id, JSON.stringify(lines))
    if (Object.keys(written.lines).length) db.prepare('UPDATE entities SET description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(written.rest || null, entity.id)
    return lines
  })()
}

/** What a scene spells out about its people, and (apply) moving it onto their cards */
export function sceneToCards(db: Database.Database, beatId: number, apply: boolean) {
  const beat = db.prepare('SELECT id, campaign_id, body FROM story_beats WHERE id = ?').get(beatId) as { id: number, campaign_id: number, body: string | null } | undefined
  if (!beat) throw createError({ statusCode: 404, message: 'Scene not found' })
  const people = db.prepare(`
    SELECT e.id, e.name FROM story_beat_entities b JOIN entities e ON e.id = b.entity_id AND e.deleted_at IS NULL
    JOIN entity_types t ON t.id = e.type_id AND t.name = 'NPC' WHERE b.beat_id = ?
  `).all(beatId) as Array<{ id: number, name: string }>
  const found = cardsFromScene(beat.body, people, getSlots(db, beat.campaign_id))
  if (apply && found.cards.length) {
    db.transaction(() => {
      const slots = getSlots(db, beat.campaign_id)
      for (const c of found.cards) {
        const desc = (db.prepare('SELECT description FROM entities WHERE id = ?').get(c.id) as { description: string | null }).description
        const now = { ...cardFromDescription(desc, slots).lines, ...ownLines(db, c.id) }
        saveCard(db, { id: c.id, campaign_id: beat.campaign_id }, Object.fromEntries(Object.entries(c.lines).map(([k, v]) => [k, v.split('\n').reduce((all, l) => addLine(all, l), now[k] ?? '')])))
      }
      db.prepare('UPDATE story_beats SET body = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(found.rest || null, beatId)
    })()
  }
  return { ...found, before: beat.body }
}
