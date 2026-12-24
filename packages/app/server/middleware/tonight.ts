import type { H3Event } from 'h3'
import { getDb } from '../utils/db'
import { getCards, getNotYet, getOption, getSlots, saveCard, sceneToCards, setOption } from '../utils/cards'
import { requireCampaign, requireRow } from '../utils/storyBoard'
import { dispatchSubRoute, type SubRoutes } from '../utils/subRouter'
import { addBlock, changeBlock, getTonight, requireBlock } from '../utils/tonight'
import { cleanSlots, type CardLines } from '../../types/cards'
import { cleanCheckEdits } from '../../types/checks'

/**
 * The Tonight page, people cards, "not yet" notes, table rulings and the check guide.
 *
 * GET    /api/tonight?campaignId                   → { blocks, lastScene, whereabouts, pinned, stocked }
 * POST   /api/tonight/blocks { campaignId, kind, title?, body?, side? … }; PATCH / DELETE /api/tonight/blocks/:id
 * POST   /api/tonight/order { main: [block ids], side: [block ids] }
 * POST   /api/tonight/place { beatId, blockId }    → the list a scene shows in (null = sorts itself)
 * GET    /api/cards?campaignId                     → { slots, cards, notYet }
 * PUT    /api/cards/slots { campaignId, slots }    → the slots every person has
 * PATCH  /api/cards/:id { lines: { look: "…" } }   → one person's card, only the lines sent change
 * GET    /api/cards/scene/:id                      → what a scene spells out about its people; POST moves it onto their cards
 * POST   /api/not-yet { entityId, text }; PATCH { text } / DELETE /api/not-yet/:id
 * GET    /api/rulings?campaignId; POST { campaignId, title, body?, session_number? }; PATCH / DELETE /api/rulings/:id
 * GET    /api/checks?campaignId; PUT { campaignId, edits }
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
const fromQuery = (event: H3Event) => requireCampaign(getDb(), getQuery(event).campaignId)
const bodyOf = async (event: H3Event) => (await readBody<Record<string, unknown>>(event)) ?? {}
const id = (event: H3Event) => Number(getRouterParam(event, 'id'))
const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)

function entity(value: unknown): { id: number, campaign_id: number } {
  const row = getDb().prepare('SELECT id, campaign_id FROM entities WHERE id = ? AND deleted_at IS NULL').get(Number(value)) as { id: number, campaign_id: number } | undefined
  if (!row) throw createError({ statusCode: 404, message: 'Entry not found' })
  return row
}
function existing(table: 'not_yet' | 'rulings', rowId: number) {
  const row = getDb().prepare(`SELECT * FROM ${table} WHERE id = ?`).get(rowId) as Record<string, unknown> | undefined
  if (!row) throw createError({ statusCode: 404, message: 'Not found' })
  return row
}
const needed = (value: string, what: string) => {
  if (!value) throw createError({ statusCode: 400, message: `${what} is required` })
  return value
}
const rulings = (campaignId: number) => getDb().prepare('SELECT id, title, body, session_number, updated_at FROM rulings WHERE campaign_id = ? ORDER BY title COLLATE NOCASE, id').all(campaignId)

const routes: SubRoutes = {
  'tonight': { GET: defineEventHandler(event => getTonight(getDb(), fromQuery(event))) },
  'tonight/blocks': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      return addBlock(getDb(), requireCampaign(getDb(), body.campaignId), body)
    }),
  },
  'tonight/blocks/:id': {
    PATCH: defineEventHandler(async event => changeBlock(getDb(), id(event), await bodyOf(event))),
    DELETE: defineEventHandler((event) => {
      const db = getDb()
      const block = requireBlock(db, id(event))
      db.transaction(() => {
        // Its scenes sort themselves again; none of them is touched otherwise
        db.prepare('UPDATE story_beats SET tonight_block_id = NULL WHERE tonight_block_id = ?').run(block.id)
        db.prepare('DELETE FROM tonight_blocks WHERE id = ?').run(block.id)
      })()
      return { ok: true }
    }),
  },
  'tonight/order': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      const db = getDb()
      const upd = db.prepare('UPDATE tonight_blocks SET side = ?, sort_order = ? WHERE id = ?')
      db.transaction(() => {
        for (const [key, side] of [['main', 0], ['side', 1]] as const) {
          if (Array.isArray(body[key])) (body[key] as unknown[]).forEach((b, i) => upd.run(side, i, Number(b)))
        }
      })()
      return { ok: true }
    }),
  },
  'tonight/place': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      const db = getDb()
      const beat = requireRow(db, 'story_beats', body.beatId)
      const block = body.blockId ? requireBlock(db, body.blockId) : null
      if (block && (block.kind !== 'scenes' || block.campaign_id !== beat.campaign_id)) throw createError({ statusCode: 400, message: 'Scenes go in a scene list' })
      db.prepare('UPDATE story_beats SET tonight_block_id = ? WHERE id = ?').run(block?.id ?? null, beat.id)
      return { ok: true }
    }),
  },
  'cards': { GET: defineEventHandler(event => getCards(getDb(), fromQuery(event))) },
  'cards/slots': {
    PUT: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      const campaignId = requireCampaign(getDb(), body.campaignId)
      setOption(getDb(), campaignId, 'card_slots', cleanSlots(body.slots))
      return getSlots(getDb(), campaignId)
    }),
  },
  'cards/scene/:id': {
    GET: defineEventHandler(event => sceneToCards(getDb(), id(event), false)),
    POST: defineEventHandler(event => sceneToCards(getDb(), id(event), true)),
  },
  'cards/:id': {
    PATCH: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      return saveCard(getDb(), entity(id(event)), (body.lines ?? {}) as CardLines)
    }),
  },
  'not-yet': {
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      const e = entity(body.entityId)
      getDb().prepare('INSERT INTO not_yet (entity_id, text) VALUES (?, ?)').run(e.id, needed(text(body.text, 500), 'text'))
      return getNotYet(getDb(), e.campaign_id)
    }),
  },
  'not-yet/:id': {
    PATCH: defineEventHandler(async (event) => {
      existing('not_yet', id(event))
      getDb().prepare('UPDATE not_yet SET text = ? WHERE id = ?').run(needed(text((await bodyOf(event)).text, 500), 'text'), id(event))
      return { ok: true }
    }),
    DELETE: defineEventHandler((event) => {
      getDb().prepare('DELETE FROM not_yet WHERE id = ?').run(id(event))
      return { ok: true }
    }),
  },
  'rulings': {
    GET: defineEventHandler(event => rulings(fromQuery(event))),
    POST: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      const campaignId = requireCampaign(getDb(), body.campaignId)
      getDb().prepare('INSERT INTO rulings (campaign_id, title, body, session_number) VALUES (?, ?, ?, ?)')
        .run(campaignId, needed(text(body.title, 200), 'title'), text(body.body, 10000), Number(body.session_number) || null)
      return rulings(campaignId)
    }),
  },
  'rulings/:id': {
    PATCH: defineEventHandler(async (event) => {
      const row = existing('rulings', id(event))
      const body = await bodyOf(event)
      getDb().prepare('UPDATE rulings SET title = ?, body = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(body.title === undefined ? row.title : needed(text(body.title, 200), 'title'), body.body === undefined ? row.body : text(body.body, 10000), id(event))
      return rulings(Number(row.campaign_id))
    }),
    DELETE: defineEventHandler((event) => {
      getDb().prepare('DELETE FROM rulings WHERE id = ?').run(id(event))
      return { ok: true }
    }),
  },
  'checks': {
    GET: defineEventHandler(event => cleanCheckEdits(getOption(getDb(), fromQuery(event), 'checks'))),
    PUT: defineEventHandler(async (event) => {
      const body = await bodyOf(event)
      const edits = cleanCheckEdits(body.edits)
      setOption(getDb(), requireCampaign(getDb(), body.campaignId), 'checks', edits)
      return edits
    }),
  },
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  if (!/^\/api\/(?:tonight|cards|not-yet|rulings|checks)(?:\/|$)/.test(path)) return
  return dispatchSubRoute(event, routes, path.slice(5))
})
