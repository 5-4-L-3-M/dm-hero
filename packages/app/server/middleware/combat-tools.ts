import { createHash } from 'node:crypto'
import { getDb } from '../utils/db'
import { getClaudeConfig } from '../utils/assistant'
import { officialRules } from '../utils/abilities'
import { ruleKey } from '../../types/abilities'
import { planFromSpell, type ActionPlan } from '../../types/action-steps'

/**
 * POST /api/combat/read-action  { name, text?, cost? }  → ActionPlan
 *   Reads a spell or multi-part action into steps with Claude (a small, cheap model),
 *   once: the result is kept by name + text and reused for everyone who has it.
 *   GET with ?name=&text= just looks it up (null if not read yet).
 * POST /api/combat/spells  { names, casterLevel }  → { [name]: { plan, text, range } }
 *   What the official rules (or an earlier reading) say these spells do, so nothing has to be read again.
 * POST /api/combat/demo  { encounterId }  → { id }
 *   Copies an encounter (with its people and effects) into a throwaway test run.
 * Served from middleware to stay out of the typed route union (see assistant-chat.ts).
 */
export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0]
  if (path === '/api/combat/read-action') return readAction(event)
  if (path === '/api/combat/spells' && event.method === 'POST') return spells(event)
  if (path === '/api/combat/demo' && event.method === 'POST') return demo(event)
})

const READ_MODEL = 'claude-haiku-5-5'

const keyFor = (name: string, text: string) => createHash('sha1').update(`${name.trim().toLowerCase()}\n${text.trim()}`).digest('hex')

async function readAction(event: Parameters<Parameters<typeof defineEventHandler>[0]>[0]) {
  const db = getDb()
  const input = event.method === 'GET' ? getQuery(event) as Record<string, string> : await readBody<{ name: string, text?: string, cost?: string, force?: boolean }>(event)
  const name = String(input?.name ?? '').trim()
  const text = String(input?.text ?? '').trim()
  if (!name) throw createError({ statusCode: 400, message: 'name is required' })
  const key = keyFor(name, text)
  const cached = db.prepare('SELECT steps FROM action_steps WHERE key = ?').get(key) as { steps: string } | undefined
  if (cached && !(input as { force?: boolean }).force) return JSON.parse(cached.steps) as ActionPlan
  if (event.method === 'GET') return null

  const { apiKey } = getClaudeConfig()
  const prompt = [
    'Turn this D&D 5e action or spell into JSON steps for a combat tracker. Use the official 5e rules for spells when only a name is given.',
    `Name: ${name}`,
    text ? `Text from the stat block: ${text}` : '',
    'Reply with ONLY a JSON object, no prose:',
    '{"cost":"action|bonus|reaction|free","level":number|null (spell level, 0 cantrip, null if not a spell),"concentration":boolean,"targets":number|null (0 = self or area),',
    '"limit":string|null,"steps":[ in order, any of:',
    '{"kind":"attack","bonus":number} (use 0 if the caster\'s bonus applies and isn\'t given),',
    '{"kind":"save","ability":"Str|Dex|Con|Int|Wis|Cha","dc":number (0 = caster\'s spell DC),"half":boolean (half damage on a success)},',
    '{"kind":"damage","dice":"2d6+3","type":"fire"}, {"kind":"heal","dice":"1d8+3"},',
    '{"kind":"condition","condition":"Prone|Restrained|Banished etc","rounds":number|null},',
    '{"kind":"note","text":"short reminder of anything else (duration, area, upcasting)"} ]}',
  ].filter(Boolean).join('\n')

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: READ_MODEL, max_tokens: 800, messages: [{ role: 'user', content: prompt }] }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } }
    throw createError({ statusCode: res.status, message: err.error?.message || `Claude API request failed (${res.status})` })
  }
  const data = await res.json() as { content: Array<{ type: string, text?: string }> }
  const raw = data.content.find(b => b.type === 'text')?.text ?? ''
  let parsed: Partial<ActionPlan>
  try {
    parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
  }
  catch {
    throw createError({ statusCode: 502, message: 'The AI reply could not be read. Try again.' })
  }
  const plan: ActionPlan = {
    name,
    cost: (['action', 'bonus', 'reaction', 'free'].includes(parsed.cost as string) ? parsed.cost : (input as { cost?: string }).cost ?? 'action') as ActionPlan['cost'],
    level: parsed.level ?? null,
    concentration: !!parsed.concentration,
    targets: parsed.targets ?? null,
    limit: parsed.limit ?? null,
    steps: Array.isArray(parsed.steps) ? parsed.steps : [],
    source: 'ai',
  }
  db.prepare(`INSERT INTO action_steps (key, name, steps) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET steps = excluded.steps, updated_at = CURRENT_TIMESTAMP`).run(key, name, JSON.stringify(plan))
  return plan
}

async function spells(event: Parameters<Parameters<typeof defineEventHandler>[0]>[0]) {
  const body = await readBody<{ names?: unknown, casterLevel?: unknown }>(event)
  const names = (Array.isArray(body?.names) ? body.names : []).map(String).slice(0, 60)
  const read = getDb().prepare('SELECT steps FROM action_steps WHERE key = ?')
  const rules = (await officialRules()).filter(r => r.kind === 'spell')
  return Object.fromEntries(names.flatMap((name) => {
    // The newer wording first when both are there
    const found = rules.filter(r => ruleKey(r.name) === ruleKey(name))
    const rule = found.find(r => !r.old) ?? found[0]
    const saved = read.get(keyFor(name, '')) as { steps: string } | undefined
    const plan = saved ? JSON.parse(saved.steps) as ActionPlan : rule ? planFromSpell(rule, Number(body.casterLevel) || 1) : null
    return plan ? [[name, { plan, text: rule?.text ?? '', range: rule?.range ?? '' }]] : []
  }))
}

async function demo(event: Parameters<Parameters<typeof defineEventHandler>[0]>[0]) {
  const db = getDb()
  const { encounterId } = await readBody<{ encounterId: number }>(event)
  const enc = db.prepare('SELECT * FROM encounters WHERE id = ? AND deleted_at IS NULL').get(encounterId) as Record<string, unknown> | undefined
  if (!enc) throw createError({ statusCode: 404, message: 'Encounter not found' })
  const copy = db.transaction(() => {
    const id = Number(db.prepare(`INSERT INTO encounters (campaign_id, session_id, name, status, round, current_turn_index, notepad, guided)
      VALUES (?, NULL, ?, 'initiative', 0, 0, ?, 1)`).run(enc.campaign_id, `${enc.name} (test run)`, enc.notepad ?? null).lastInsertRowid)
    const parts = db.prepare(`SELECT p.*, CASE WHEN t.name = 'Player' THEN CAST(json_extract(e.metadata, '$.hp') AS INTEGER) END AS own_hp
      FROM encounter_participants p LEFT JOIN entities e ON e.id = p.entity_id LEFT JOIN entity_types t ON t.id = e.type_id
      WHERE p.encounter_id = ? ORDER BY p.sort_order`).all(encounterId) as Array<Record<string, unknown>>
    const cols = ['entity_id', 'monster_id', 'display_name', 'duplicate_index', 'initiative', 'current_hp', 'max_hp', 'temp_hp', 'sort_order', 'notes', 'kind', 'in_reserve', 'boss']
    const ins = db.prepare(`INSERT INTO encounter_participants (encounter_id, ${cols.join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})`)
    for (const p of parts) {
      // Everyone starts fresh: full HP (a champion's of today), in the fight
      const max = p.own_hp || p.max_hp
      const row: Record<string, unknown> = { ...p, max_hp: max, current_hp: max, temp_hp: 0 }
      ins.run(id, ...cols.map(c => row[c] ?? null))
    }
    return id
  })
  return { id: copy() }
}
