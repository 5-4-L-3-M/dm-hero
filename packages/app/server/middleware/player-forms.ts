import { getDb } from '../utils/db'
import { addForm, changeForm, removeForm, turnInto } from '../utils/formSwitch'
import { formBlock, getForm } from '../utils/playerForms'
import { dispatchSubRoute, type SubRoutes } from '../utils/subRouter'

/**
 * Other shapes of a champion (Wild Shape, a werewolf), with a creature's stats from the library.
 *
 * POST   /api/player-forms { player_id, monster_id, name?, image?, ac?, own_bar?, hp_max?, falls_back?, temp_hp? }
 * POST   /api/player-forms/turn { player_id, form_id | null }  → into that form, or back to themselves
 * GET    /api/player-forms/:id  → the form and its stat block
 * PATCH  /api/player-forms/:id  → name, image, ac, hp_max null = what the creature says
 * DELETE /api/player-forms/:id
 * They also come with each champion in /api/players/status. The stream never gets them.
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
const id = (event: Parameters<typeof getRouterParam>[0]) => getRouterParam(event, 'id')
const routes: SubRoutes = {
  '': { POST: defineEventHandler(async event => addForm(getDb(), (await readBody(event)) ?? {})) },
  'turn': {
    POST: defineEventHandler(async (event) => {
      const body = await readBody<{ player_id: number, form_id: number | null }>(event)
      turnInto(getDb(), body?.player_id, body?.form_id ?? null)
      return { ok: true }
    }),
  },
  ':id': {
    GET: defineEventHandler((event) => {
      const form = getForm(getDb(), Number(id(event)))
      if (!form) throw createError({ statusCode: 404, message: 'Form not found' })
      return { ...form, block: formBlock(getDb(), form) }
    }),
    PATCH: defineEventHandler(async event => changeForm(getDb(), id(event), (await readBody(event)) ?? {})),
    DELETE: defineEventHandler(event => removeForm(getDb(), id(event))),
  },
}

export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]!
  if (/^\/api\/player-forms(?:\/|$)/.test(path)) return dispatchSubRoute(event, routes, path.slice(17))
})
