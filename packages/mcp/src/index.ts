// The shebang is added by the build's esbuild banner (see package.json).
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { readFile } from 'node:fs/promises'
import { basename, extname, resolve } from 'node:path'
import apiRoutes from './routes.generated.json'

/**
 * dm-hero-mcp — stdio MCP server that lets an AI agent put content into a
 * running DM Hero instance (the packaged Electron app, or the dev server).
 *
 * The AI never needs the source: it calls `get_contract` to learn the schema,
 * `preview_import` to dry-run, then `import_entities` to commit. All it talks to
 * is the app's local HTTP API.
 *
 * App URL resolution (most reliable first):
 *   1. first CLI argument            (the "Connect your AI" helper passes this)
 *   2. env DM_HERO_URL
 *   3. default http://127.0.0.1:3456 (Electron production Nitro port)
 * Dev server users pass http://localhost:3000.
 */
const baseUrl = (process.argv[2] || process.env.DM_HERO_URL || 'http://127.0.0.1:3456').replace(/\/+$/, '')

/** A DM Hero that runs online wants its key (DM_HERO_KEY there, DM_HERO_KEY here) */
const keyHeader: Record<string, string> = process.env.DM_HERO_KEY ? { Authorization: `Bearer ${process.env.DM_HERO_KEY}` } : {}

interface ApiResult { ok: boolean, status: number, body: unknown }

// Candidate base URLs to try in order. Node's fetch resolves `localhost` to
// IPv6 ::1 first, but the dev/Electron server binds IPv4 127.0.0.1 — so a
// `localhost` URL can fail with "fetch failed" even though the app is up. We
// transparently fall back to the 127.0.0.1 form for cross-platform reliability.
const baseCandidates = [baseUrl, baseUrl.replace('localhost', '127.0.0.1')]
  .filter((v, i, a) => a.indexOf(v) === i)

async function fetchJson(url: string, init?: RequestInit): Promise<ApiResult> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'x-dm-hero-client': 'connector', ...keyHeader, ...(init?.headers ?? {}) },
  })
  let body: unknown
  const text = await res.text()
  try {
    body = text ? JSON.parse(text) : null
  }
  catch {
    body = text
  }
  return { ok: res.ok, status: res.status, body }
}

async function callApi(path: string, init?: RequestInit): Promise<ApiResult> {
  let lastErr: Error | null = null
  for (const base of baseCandidates) {
    try {
      return await fetchJson(`${base}${path}`, init)
    }
    catch (err) {
      lastErr = err as Error // connection error → try the next candidate
    }
  }
  return {
    ok: false,
    status: 0,
    body: `Could not reach DM Hero at ${baseUrl}. Is the app running? (${lastErr?.message ?? 'unknown error'})`,
  }
}

/** POST multipart/form-data (images, PDFs) – no JSON content-type header */
async function callApiForm(path: string, form: FormData): Promise<ApiResult> {
  let lastErr: Error | null = null
  for (const base of baseCandidates) {
    try {
      const res = await fetch(`${base}${path}`, { method: 'POST', body: form, headers: { 'x-dm-hero-client': 'connector', ...keyHeader } })
      const text = await res.text()
      let body: unknown
      try {
        body = text ? JSON.parse(text) : null
      }
      catch {
        body = text
      }
      return { ok: res.ok, status: res.status, body }
    }
    catch (err) {
      lastErr = err as Error
    }
  }
  return { ok: false, status: 0, body: `Could not reach DM Hero at ${baseUrl}. Is the app running? (${lastErr?.message ?? 'unknown error'})` }
}

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp'])
const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf',
}

/**
 * Load a file for upload from a local path (the MCP runs on the user's machine,
 * same as the app) or a http(s) URL. Returns null + reason on failure.
 */
async function loadFile(source: { filePath?: string, url?: string }, allowedExt: Set<string>, maxBytes: number): Promise<{ blob: Blob, name: string } | { error: string }> {
  if (source.filePath) {
    const abs = resolve(source.filePath)
    const ext = extname(abs).toLowerCase()
    if (!allowedExt.has(ext)) return { error: `Unsupported file type "${ext}". Allowed: ${[...allowedExt].join(', ')}` }
    try {
      const data = await readFile(abs)
      if (data.byteLength > maxBytes) return { error: `File is too large (${Math.round(data.byteLength / 1024 / 1024)} MB, max ${Math.round(maxBytes / 1024 / 1024)} MB)` }
      return { blob: new Blob([data], { type: MIME_BY_EXT[ext] }), name: basename(abs) }
    }
    catch (err) {
      return { error: `Could not read "${abs}": ${(err as Error).message}` }
    }
  }
  if (source.url) {
    let res: Response
    try {
      res = await fetch(source.url)
    }
    catch (err) {
      return { error: `Could not download "${source.url}": ${(err as Error).message}` }
    }
    if (!res.ok) return { error: `Could not download "${source.url}": HTTP ${res.status}` }
    const data = await res.arrayBuffer()
    if (data.byteLength > maxBytes) return { error: `Download is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB)` }
    // Name from the URL path, fall back to the content-type
    let name = basename(new URL(source.url).pathname) || 'download'
    if (!allowedExt.has(extname(name).toLowerCase())) {
      const ct = res.headers.get('content-type') || ''
      const ext = ct.includes('png') ? '.png' : ct.includes('gif') ? '.gif' : ct.includes('webp') ? '.webp' : ct.includes('pdf') ? '.pdf' : ct.includes('jpeg') || ct.includes('jpg') ? '.jpg' : ''
      if (!ext || !allowedExt.has(ext)) return { error: `Unsupported file type from "${source.url}" (content-type ${ct || 'unknown'})` }
      name = `${name}${ext}`
    }
    return { blob: new Blob([data], { type: MIME_BY_EXT[extname(name).toLowerCase()] }), name }
  }
  return { error: 'Pass either filePath or url.' }
}

function asText(value: unknown): { content: { type: 'text', text: string }[] } {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  return { content: [{ type: 'text', text }] }
}

// --- payload schema (the server does authoritative validation; this gives the
// AI structured guidance + catches obvious shape mistakes early) ---
const entitySchema = z.object({
  ref: z.string().describe('Local id within this payload, e.g. "npc:1". Relations reference these.'),
  type: z.enum(['NPC', 'Location', 'Item', 'Faction', 'Lore']),
  name: z.string(),
  description: z.string().optional().describe('Markdown. Cross-link other entities of this payload with {{ref:npc:1}} (or existing ones with {{ref:existing:12}}) – resolved to real links on import.'),
  metadata: z.record(z.string(), z.any()).optional().describe('Per-type fields (race/class/type/rarity…). See get_contract. Values may be keys or localized names.'),
  tags: z.array(z.string()).optional().describe('Lowercase a-z + hyphens; created if missing.'),
  folder: z.string().optional().describe('Folder name for NPC/Item/Faction/Lore; created if missing.'),
})
const relationSchema = z.object({
  from: z.string().describe('A payload ref ("npc:1"), OR an entity that already exists as "existing:<id>" (find ids with search_entities).'),
  to: z.string().describe('A payload ref ("item:1"), OR an entity that already exists as "existing:<id>".'),
  type: z.string().describe('Relation key — see get_contract.relationTypes (e.g. owns, knows, livesIn).'),
})

const updateSchema = z.object({
  id: z.number().int().positive().describe('Existing entity id (get it via search_entities).'),
  name: z.string().optional().describe('New name.'),
  description: z.string().optional().describe('New description ("" clears it).'),
  metadata: z.record(z.string(), z.any()).optional().describe('Fields to MERGE into existing metadata; set a key to null to remove it. See get_contract for per-type fields.'),
  folder: z.string().nullable().optional().describe('Folder name (created if missing); "" or null removes from folder.'),
  tags: z.array(z.string()).optional().describe('REPLACES the entity\'s whole tag set (lowercase a-z + hyphens).'),
})

const server = new McpServer({ name: 'dm-hero', version: '1.3.0' })

server.registerTool('what_can_i_do', {
  description: 'Call this when the user asks what you can do with DM Hero, or at the start of a bigger job (e.g. "import this one-shot PDF"). Returns a plain-language overview of every capability, how to ask for it, and the rules you follow (preview → confirm). Repeat it to the user in THEIR language.',
  inputSchema: {},
}, async () => asText({
  overview: 'I can turn adventure material (PDFs, notes, your descriptions) into a complete DM Hero campaign – and maintain it afterwards. Everything I do goes through DM Hero\'s local API on this machine; nothing leaves your computer.',
  capabilities: [
    { area: 'Campaigns', canDo: 'list campaigns, create a new campaign', askLike: '"Put this into my Curse of Strahd campaign" / "Create a campaign called Frostmaw"' },
    { area: 'Entities', canDo: 'create NPCs, locations, items, factions and lore entries – with race/class/type/rarity metadata, tags and folders; cross-link them in descriptions; link them with relations (owns, livesIn, knows, memberOf, …) – including linking two entries that already exist; edit or rename existing ones; archive or delete them', askLike: '"Create all NPCs and places from this PDF" / "Make Borin the owner of the Sword of Dawn" / "Archive everything from chapter 1"' },
    { area: 'Images', canDo: 'set a portrait/image for any entity and a cover for a session – from a file on this computer or a URL', askLike: '"Use ~/Downloads/borin.png as Borin\'s portrait" / "Set this map as the session cover"' },
    { area: 'Documents', canDo: 'attach markdown documents (letters, handouts, backstories, stat blocks) or PDFs to an entity', askLike: '"Attach the letter from page 12 to the mayor"' },
    { area: 'Sessions', canDo: 'list sessions, create a session with number, date, in-game date, summary and notes; update summaries/notes afterwards', askLike: '"Summarize what happened tonight into session 4" / "Create session 1 for the one-shot with the intro text as notes"' },
    { area: 'Groups', canDo: 'list groups, create groups (the party, a cult, the villains of a chapter) and add members', askLike: '"Group the three cultists as \'Cult of the Eye\'"' },
    { area: 'Maps', canDo: 'create maps from an image, place NPCs/items as markers and locations as areas (circles) on them', askLike: '"Add the region map from page 3 and place Eichwald and the ruins on it"' },
    { area: 'Encounters', canDo: 'prepare combat encounters with participants (NPCs as monsters) and HP, optionally attached to a session', askLike: '"Prepare the ambush encounter with 4 goblins and the boss"' },
    { area: 'Story Board', canDo: 'read the board, add beats to a cluster or loose ideas to the sparks shelf, move beats, plan them on the run sheet, log them as played, create clusters/storylines', askLike: '"Add these three rumors as sparks" / "Mark the ambush as played in session 5" / "What is planned for next session?"' },
    { area: 'Quests', canDo: 'list, create and update quests (status, giver, place, reward, objectives)', askLike: '"Add the missing-ship quest, given by the harbormaster" / "Tick off the first objective"' },
    { area: 'Clocks', canDo: 'standalone scene / session clocks with no faction: create, tick, tie to a beat, clear after play', askLike: '"Start a 6-segment air clock on the hull beat" / "Tick the air clock" / "Clear tonight\'s clocks"' },
    { area: 'World', canDo: 'faction agendas with progress clocks, dated world events on the in-game calendar', askLike: '"Advance the Tide Court\'s clock by 2" / "On the 3rd of Frostmoon the bridge collapses"' },
    { area: 'Naval', canDo: 'put ships (from the ship table or custom) into an encounter for ship-to-ship combat; set a character\'s ship role and rank (Captain, First Mate, Master Bosun, …) via update_entities', askLike: '"Add the Whritekeel ship and a pirate Prowler to tonight\'s encounter" / "Make Cassian the Captain"' },
    { area: 'Champions and gods', canDo: 'gods and what they have a hold on, each champion\'s steps back to their god, goals with several ways in, how thin the veil is, songs', askLike: '"Give Lyra five ways to find the arch" / "The Tide has a secret hold on the inn"' },
    { area: 'The bigger world', canDo: 'add your own boards and cards, keep secrets with clues, mark things idea / canon / locked, put open decisions in front of you, note what you improvised, set up the Hubs page', askLike: '"Put a lost-goat notice on the wanted board" / "Lock Honor\'s death as canon"' },
    { area: 'Player board', canDo: 'put people, places, pictures, notes and money On deck (only you see it) or on a board players see on the stream; everything but the picture stays hidden until you show it', askLike: '"Put the three suspects On deck" / "Add a note to the Old City board: who paid the stonecutter?"' },
    { area: 'Reference data', canDo: 'list and add custom classes and races', askLike: '"Add Gunslinger as a class"' },
    { area: 'Stat blocks & encounters', canDo: 'read and write NPC stat blocks; rename encounters, add/edit/remove participants (HP, initiative, combat notes); edit or remove ships', askLike: '"Make Edda a CR 6 caster" / "Give the boss 120 HP"' },
    { area: 'Anything else', canDo: 'reach every part of DM Hero through its API (list_api_routes + api_request): edit or delete sessions, calendar events, maps, documents, relations, tags, folders, groups, roll tables, shops, settings …', askLike: '"Move the festival to the 12th" / "Delete the old map marker"' },
    { area: 'DM Screen', canDo: 'read, add and edit DM Screen sections (the pinned rules reference)', askLike: '"Put the naval combat rules on my DM Screen"' },
    { area: 'Reading', canDo: 'look up what already exists: search entities, read one entity in full (relations, documents, tags), list sessions/groups/maps/encounters', askLike: '"What do we know about the mayor?" / "Which sessions exist?"' },
  ],
  rules: [
    'I never guess the campaign – I list campaigns and ask if unclear.',
    'Before creating or changing anything I show a short summary (preview) and wait for your OK. Deleting always shows a preview first and needs an explicit confirmation.',
    'I prefer linking to existing entities over creating duplicates (previews warn me about same-name entities).',
    'I archive rather than delete unless you explicitly want something gone.',
  ],
  typicalWorkflow: [
    '1. You hand me a source (PDF/text) and name the campaign.',
    '2. I call get_contract, extract NPCs/locations/items/factions/lore, plan groups, maps and encounters, and show you the plan.',
    '3. After your OK: import_entities (with cross-links), then images, documents, groups, map markers, encounters, and a session with the intro.',
    '4. I report what was created with ids, and you can ask me to adjust anything.',
  ],
}))

server.registerTool('list_campaigns', {
  description: 'List the campaigns in DM Hero (id + name). Call this whenever you need a campaignId. NEVER guess a campaignId — if the user has not clearly named which campaign to import into, call this and ASK the user which one. Entities must land in the campaign the user intends, never a random one.',
  inputSchema: {},
}, async () => {
  const r = await callApi('/api/campaigns')
  if (!r.ok) return asText(r.body)
  const list = Array.isArray(r.body)
    ? (r.body as { id: number, name: string }[]).map(c => ({ id: c.id, name: c.name }))
    : r.body
  return asText(list)
})

server.registerTool('create_campaign', {
  description: 'Create a NEW campaign in DM Hero and return its id + name. Use this when the user wants the imported content to live in a fresh campaign rather than an existing one — then pass the returned id to preview_import / import_entities. Ask the user before creating; do not invent campaigns unprompted.',
  inputSchema: {
    name: z.string().min(1).describe('Campaign name.'),
    description: z.string().optional().describe('Optional short description.'),
  },
}, async ({ name, description }) => {
  const r = await callApi('/api/campaigns', { method: 'POST', body: JSON.stringify({ name, description }) })
  if (!r.ok) return asText(r.body)
  const c = r.body as { id: number, name: string }
  return asText({ id: c.id, name: c.name })
})

server.registerTool('get_contract', {
  description: 'ALWAYS CALL THIS FIRST before importing. Returns DM Hero\'s import contract: valid entity types, all relation-type keys (grouped by what they connect), available races/classes/item-types/rarities (global, including custom ones), the metadata shape per entity type, and a full example payload. Use it to build a valid import.',
  inputSchema: {},
}, async () => {
  const r = await callApi('/api/import/contract')
  return asText(r.body)
})

server.registerTool('preview_import', {
  description: 'Dry-run an import: validates the payload and returns what WOULD be created (resolved metadata keys, counts, new tags/folders, text links, and a readable `links` list that flags links that already exist) WITHOUT writing anything, plus WARNINGS for entities that already exist with the same name (link those as existing:<id> instead of creating twins). To only LINK entities that already exist (e.g. "Sif worships the Matron of Ravens"), leave entities empty and pass relations with existing:<id> on both ends. Always preview before importing and show the user a short summary of what will be created; only import after they confirm.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    entities: z.array(entitySchema).optional().describe('New entities. Leave empty/omit to only link existing ones via relations.'),
    relations: z.array(relationSchema).optional(),
  },
}, async (payload) => {
  const r = await callApi('/api/import/bulk?dryRun=true', { method: 'POST', body: JSON.stringify(payload) })
  return asText(r.body)
})

server.registerTool('import_entities', {
  description: 'Commit an import: creates the entities + relations (+ tags/folders) in DM Hero and returns a summary with the new ids. Also links entities that already exist: leave entities empty and pass relations with existing:<id> on both ends. Only call this after the user has confirmed a preview_import.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    entities: z.array(entitySchema).optional().describe('New entities. Leave empty/omit to only link existing ones via relations.'),
    relations: z.array(relationSchema).optional(),
  },
}, async (payload) => {
  const r = await callApi('/api/import/bulk', { method: 'POST', body: JSON.stringify(payload) })
  return asText(r.body)
})

server.registerTool('search_entities', {
  description: 'Find entities that ALREADY EXIST in a campaign and get their ids. Real use: a PDF says "lives in Eichwald, knows Mayor Hane, owns the Sword of Y" — search each name to get its id, then reference it in a relation as "existing:<id>" (import_entities) or edit it (update_entities). With no query it lists what the campaign has (optionally filtered by type). ALWAYS prefer linking to an existing entity over creating a duplicate.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    query: z.string().optional().describe('Name to search for (case-insensitive substring). Omit to list all.'),
    type: z.enum(['NPC', 'Location', 'Item', 'Faction', 'Lore']).optional(),
    limit: z.number().int().positive().optional().describe('Max results (default 100, capped 500).'),
  },
}, async ({ campaignId, query, type, limit }) => {
  const params = new URLSearchParams({ campaignId: String(campaignId) })
  if (query) params.set('q', query)
  if (type) params.set('type', type)
  if (limit) params.set('limit', String(limit))
  const r = await callApi(`/api/import/entities?${params.toString()}`)
  return asText(r.body)
})

server.registerTool('preview_update', {
  description: 'Dry-run an edit of existing entities: validates and returns what WOULD change (merged metadata, resolved folder/tags) WITHOUT writing. Always preview before updating so the user can confirm.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    updates: z.array(updateSchema).min(1),
  },
}, async (payload) => {
  const r = await callApi('/api/import/update?dryRun=true', { method: 'POST', body: JSON.stringify(payload) })
  return asText(r.body)
})

server.registerTool('update_entities', {
  description: 'Edit existing entities the user asked you to change: set name/description, MERGE metadata (a key set to null removes it), move to a folder, or REPLACE tags. Target each by its id (from search_entities). Only the fields you pass change. Preview with preview_update first and only commit after the user confirms.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    updates: z.array(updateSchema).min(1),
  },
}, async (payload) => {
  const r = await callApi('/api/import/update', { method: 'POST', body: JSON.stringify(payload) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

server.registerTool('set_entity_image', {
  description: 'Give an existing entity (NPC, location, item, faction, lore) a portrait/image. Pass a LOCAL file path (the app and this MCP run on the same machine) OR a http(s) URL. jpg/png/gif/webp, max 8 MB. The new image becomes the primary image (older ones stay in the gallery). Get the entity id via search_entities.',
  inputSchema: {
    entityId: z.number().int().positive(),
    filePath: z.string().optional().describe('Absolute or relative local path to the image file.'),
    url: z.string().url().optional().describe('http(s) URL of the image (downloaded by the MCP, then uploaded to DM Hero).'),
  },
}, async ({ entityId, filePath, url }) => {
  const file = await loadFile({ filePath, url }, IMAGE_EXT, 8 * 1024 * 1024)
  if ('error' in file) return asText({ ok: false, error: file.error })
  const form = new FormData()
  form.append('images', file.blob, file.name)
  const r = await callApiForm(`/api/entities/${entityId}/upload-image`, form)
  return asText(r.body)
})

server.registerTool('set_session_cover', {
  description: 'Set the cover image of a session. Pass a LOCAL file path OR a http(s) URL (jpg/png/gif/webp, max 8 MB). Get the session id via list_sessions.',
  inputSchema: {
    sessionId: z.number().int().positive(),
    filePath: z.string().optional(),
    url: z.string().url().optional(),
  },
}, async ({ sessionId, filePath, url }) => {
  const file = await loadFile({ filePath, url }, IMAGE_EXT, 8 * 1024 * 1024)
  if ('error' in file) return asText({ ok: false, error: file.error })
  const form = new FormData()
  form.append('sessionId', String(sessionId))
  form.append('images', file.blob, file.name)
  const r = await callApiForm('/api/session-images/upload', form)
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

server.registerTool('add_document', {
  description: 'Attach a document to an existing entity: either a text/markdown document (title + content, e.g. a letter, a handout, a backstory) OR a PDF from a local file path. Entity links like {{npc:123}} are allowed in content. Get the entity id via search_entities.',
  inputSchema: {
    entityId: z.number().int().positive(),
    title: z.string().min(1),
    content: z.string().optional().describe('Markdown content for a text document.'),
    pdfPath: z.string().optional().describe('Local path to a PDF (max 20 MB) instead of content.'),
    date: z.string().optional().describe('ISO date (YYYY-MM-DD) shown on the document; defaults to today.'),
    forPlayers: z.boolean().optional().describe('true only for a letter or book page players could read: it gets the parchment look and can be put on the stream. Leave it out for notes, secrets, backstories and sheets. One page per document.'),
  },
}, async ({ entityId, title, content, pdfPath, date, forPlayers }) => {
  if (pdfPath) {
    const file = await loadFile({ filePath: pdfPath }, new Set(['.pdf']), 20 * 1024 * 1024)
    if ('error' in file) return asText({ ok: false, error: file.error })
    const form = new FormData()
    form.append('entityId', String(entityId))
    form.append('title', title)
    form.append('document_type', 'pdf')
    form.append('file', file.blob, file.name)
    const r = await callApiForm('/api/entity-documents/upload-pdf', form)
    return asText(r.body)
  }
  if (content === undefined) return asText({ ok: false, error: 'Pass either content (markdown) or pdfPath.' })
  const r = await callApi(`/api/entities/${entityId}/documents`, {
    method: 'POST',
    body: JSON.stringify({ title, content, date: date || new Date().toISOString().slice(0, 10), is_page: forPlayers === true }),
  })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

const sessionFields = {
  title: z.string().min(1).optional(),
  session_number: z.number().int().optional(),
  date: z.string().optional().describe('Real-world date, ISO (YYYY-MM-DD).'),
  summary: z.string().optional().describe('Short summary shown on the session card.'),
  notes: z.string().optional().describe('Full session notes (markdown, entity links like {{npc:123}} allowed).'),
  duration_minutes: z.number().int().nonnegative().optional(),
  in_game_year_start: z.number().int().optional(),
  in_game_month_start: z.number().int().min(1).optional().describe('1-based month in the campaign calendar.'),
  in_game_day_start: z.number().int().min(1).optional().describe('Day of month (1-31).'),
  in_game_year_end: z.number().int().optional(),
  in_game_month_end: z.number().int().min(1).optional(),
  in_game_day_end: z.number().int().min(1).optional(),
}

interface SessionRow {
  id: number
  session_number: number | null
  title: string
  date: string | null
  summary: string | null
  notes: string | null
  duration_minutes: number | null
  in_game_date_start: string | null
  in_game_date_end: string | null
  in_game_year_start: number | null
  in_game_month_start: number | null
  in_game_day_start: number | null
  in_game_year_end: number | null
  in_game_month_end: number | null
  in_game_day_end: number | null
}

async function fetchSessions(campaignId: number): Promise<SessionRow[] | ApiResult> {
  const r = await callApi(`/api/sessions?campaignId=${campaignId}`)
  if (!r.ok || !Array.isArray(r.body)) return r
  return r.body as SessionRow[]
}

server.registerTool('list_sessions', {
  description: 'List the sessions of a campaign (id, number, title, date, in-game date, summary). Use it to find a sessionId for update_session / set_session_cover, or to know what already happened.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const sessions = await fetchSessions(campaignId)
  if (!Array.isArray(sessions)) return asText(sessions.body)
  return asText(sessions.map(s => ({
    id: s.id,
    session_number: s.session_number,
    title: s.title,
    date: s.date,
    in_game: s.in_game_year_start ? `${s.in_game_year_start}-${s.in_game_month_start}-${s.in_game_day_start}` : null,
    duration_minutes: s.duration_minutes,
    summary: s.summary,
  })))
})

server.registerTool('create_session', {
  description: 'Create a session (play session / game night) in a campaign with title, number, date, summary, notes and optional in-game date. Ask the user for the campaign if unclear (list_campaigns).',
  inputSchema: {
    campaignId: z.number().int().positive(),
    ...sessionFields,
    title: z.string().min(1),
  },
}, async (payload) => {
  const r = await callApi('/api/sessions', { method: 'POST', body: JSON.stringify(payload) })
  return asText(r.body)
})

server.registerTool('update_session', {
  description: 'Edit an existing session. Only the fields you pass change (e.g. append notes, set a summary, fix the date). Get the id via list_sessions.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    sessionId: z.number().int().positive(),
    ...sessionFields,
  },
}, async ({ campaignId, sessionId, ...changes }) => {
  // The app's PATCH replaces every field, so merge with the current row first
  const sessions = await fetchSessions(campaignId)
  if (!Array.isArray(sessions)) return asText(sessions.body)
  const current = sessions.find(s => s.id === sessionId)
  if (!current) return asText({ ok: false, error: `Session ${sessionId} not found in campaign ${campaignId}` })
  const merged = { ...current, ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) }
  const r = await callApi(`/api/sessions/${sessionId}`, { method: 'PATCH', body: JSON.stringify(merged) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Archive / delete
// ---------------------------------------------------------------------------

server.registerTool('archive_entities', {
  description: 'Archive (hide) or unarchive entities. Archived entities stay in the database and can be restored – prefer this over delete_entities. Child entities are archived along. Get ids via search_entities and confirm with the user first.',
  inputSchema: {
    entityIds: z.array(z.number().int().positive()).min(1),
    archive: z.boolean().default(true).describe('true = archive, false = restore.'),
  },
}, async ({ entityIds, archive }) => {
  const results = []
  for (const id of entityIds) {
    const r = await callApi(`/api/entities/${id}/archive`, { method: 'PATCH', body: JSON.stringify({ archive }) })
    results.push({ id, ok: r.ok, result: r.body })
  }
  return asText(results)
})

const TYPE_ROUTES: Record<string, string> = { NPC: 'npcs', Location: 'locations', Item: 'items', Faction: 'factions', Lore: 'lore' }

server.registerTool('delete_entities', {
  description: 'Soft-delete entities (they disappear from the app; relations, map markers and pins are cleaned up). DESTRUCTIVE: first call with confirm=false to get a preview (names + types), show it to the user, and only call again with confirm=true after they agreed. Consider archive_entities instead.',
  inputSchema: {
    entityIds: z.array(z.number().int().positive()).min(1),
    confirm: z.boolean().default(false).describe('false = preview only (nothing is deleted).'),
  },
}, async ({ entityIds, confirm }) => {
  const preview: Array<{ id: number, name?: string, type?: string, error?: string }> = []
  for (const id of entityIds) {
    const r = await callApi(`/api/entities/${id}`)
    if (!r.ok) {
      preview.push({ id, error: `not found (HTTP ${r.status})` })
      continue
    }
    const body = r.body as { entity?: { name?: string }, type?: { name?: string } }
    preview.push({ id, name: body.entity?.name, type: body.type?.name })
  }
  if (!confirm) return asText({ preview, note: 'Nothing deleted. Call again with confirm=true after the user agreed.' })

  const results = []
  for (const p of preview) {
    const route = p.type ? TYPE_ROUTES[p.type] : undefined
    if (!route) {
      results.push({ id: p.id, ok: false, error: p.error ?? `unsupported type ${p.type}` })
      continue
    }
    const r = await callApi(`/api/${route}/${p.id}`, { method: 'DELETE' })
    results.push({ id: p.id, name: p.name, ok: r.ok, result: r.ok ? 'deleted' : r.body })
  }
  return asText(results)
})

// ---------------------------------------------------------------------------
// Read back
// ---------------------------------------------------------------------------

server.registerTool('get_entity', {
  description: 'Read one entity in full: name, description, metadata, tags, folder, image, its relations (both directions, with the linked entity names) and its documents. Use it to check what is already known before adding/changing something, or to verify an import.',
  inputSchema: { entityId: z.number().int().positive() },
}, async ({ entityId }) => {
  const [entity, relations, documents, tags] = await Promise.all([
    callApi(`/api/entities/${entityId}`),
    callApi(`/api/entities/${entityId}/connections`),
    callApi(`/api/entities/${entityId}/documents`),
    callApi(`/api/entities/${entityId}/tags`),
  ])
  if (!entity.ok) return asText(entity.body)
  const docs = Array.isArray(documents.body)
    ? (documents.body as Array<{ id: number, title: string, date: string, content?: string, document_type?: string }>)
        .map(d => ({ id: d.id, title: d.title, date: d.date, type: d.document_type ?? 'text', content: d.content }))
    : documents.body
  return asText({ ...(entity.body as object), relations: relations.body, documents: docs, tags: tags.body })
})

server.registerTool('update_item_links', {
  description: 'Change items a character carries, or any other relation: clear or set the missing flag (stolen / lost / taken; null = back with them), set quantity, equipped or a note, or change the relation type. Target each by the relationId shown in get_entity, plus the entityId you read it from. Only the fields you pass change; the rest of the link is kept.',
  inputSchema: {
    updates: z.array(z.object({
      entityId: z.number().int().positive().describe('The character/NPC whose get_entity shows this relation'),
      relationId: z.number().int().positive(),
      missing: z.enum(['stolen', 'lost', 'taken']).nullable().optional().describe('null clears it: the item is back with them'),
      quantity: z.number().int().positive().optional(),
      equipped: z.boolean().optional(),
      text: z.string().nullable().optional(),
      relationType: z.string().optional(),
    }).strict()).min(1),
  },
}, async ({ updates }) => {
  const results: unknown[] = []
  const cache = new Map<number, Array<{ relationId: number, entityName: string, relationNotes: unknown }>>()
  for (const u of updates) {
    if (!cache.has(u.entityId)) {
      const c = await callApi(`/api/entities/${u.entityId}/connections`)
      const list = (c.body as { connections?: unknown[] } | null)?.connections
      cache.set(u.entityId, Array.isArray(list) ? list as never : [])
    }
    const rel = cache.get(u.entityId)!.find(r => r.relationId === u.relationId)
    if (!rel) {
      results.push({ relationId: u.relationId, ok: false, result: `Relation ${u.relationId} not found on entity ${u.entityId}` })
      continue
    }
    let current: Record<string, unknown> = {}
    if (rel.relationNotes && typeof rel.relationNotes === 'object') current = { ...(rel.relationNotes as Record<string, unknown>) }
    else if (typeof rel.relationNotes === 'string' && rel.relationNotes.trim()) current = { text: rel.relationNotes }
    const notes: Record<string, unknown> = { quantity: 1, equipped: false, ...current }
    if (u.quantity !== undefined) notes.quantity = u.quantity
    if (u.equipped !== undefined) notes.equipped = u.equipped
    if (u.text !== undefined) {
      if (u.text) notes.text = u.text
      else delete notes.text
    }
    if (u.missing !== undefined) {
      if (u.missing) notes.missing = u.missing
      else delete notes.missing
    }
    if (notes.missing) notes.equipped = false
    const r = await callApi(`/api/entity-relations/${u.relationId}`, { method: 'PATCH', body: JSON.stringify({ relationType: u.relationType, notes }) })
    results.push({ relationId: u.relationId, item: rel.entityName, ok: r.ok, notes: r.ok ? notes : undefined, result: r.ok ? undefined : r.body })
  }
  return asText(results)
})

server.registerTool('get_purse', {
  description: 'Read a player character\'s purse (the coins on their Inventory tab): coin counts per currency code (e.g. PP, GP, SP, CP), the total in the base unit, and the campaign\'s currencies.',
  inputSchema: { playerId: z.number().int().positive() },
}, async ({ playerId }) => {
  const r = await callApi(`/api/players/${playerId}/coins`)
  return asText(r.body)
})

server.registerTool('update_purse', {
  description: 'Change a player character\'s purse. add = coins to add per currency code (negative to spend, e.g. { GP: -212 }); coins = set the whole purse instead. Codes come from get_purse. Coins never go below 0. Show the user what you will change and wait for OK.',
  inputSchema: {
    playerId: z.number().int().positive(),
    add: z.record(z.string(), z.number().int()).optional(),
    coins: z.record(z.string(), z.number().int().nonnegative()).optional(),
  },
}, async ({ playerId, add, coins }) => {
  if (!add && !coins) return asText({ ok: false, error: 'Pass add or coins.' })
  let next: Record<string, number> = { ...(coins ?? {}) }
  if (!coins) {
    const cur = await callApi(`/api/players/${playerId}/coins`)
    if (!cur.ok) return asText(cur.body)
    next = { ...((cur.body as { coins?: Record<string, number> }).coins ?? {}) }
  }
  for (const [code, n] of Object.entries(add ?? {})) next[code] = Math.max(0, (next[code] ?? 0) + n)
  const r = await callApi(`/api/players/${playerId}/coins`, { method: 'PUT', body: JSON.stringify({ coins: next }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

server.registerTool('list_groups', {
  description: 'List the entity groups of a campaign (id, name, description, member count). Groups collect entities that belong together (a party, a cult, "the villains of chapter 2").',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/groups?campaignId=${campaignId}`)
  if (!r.ok || !Array.isArray(r.body)) return asText(r.body)
  return asText((r.body as Array<{ id: number, name: string, description: string | null, _counts?: { total?: number } }>)
    .map(g => ({ id: g.id, name: g.name, description: g.description, members: g._counts?.total ?? null })))
})

server.registerTool('create_group', {
  description: 'Create a group and optionally add existing entities as members (ids from search_entities / import_entities). Suggest groups to the user when a source clearly has one (the adventuring party, a gang, the villagers) and create them after confirmation.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    name: z.string().min(1),
    description: z.string().optional(),
    color: z.string().optional().describe('Hex colour like #D4A574 (optional).'),
    icon: z.string().optional().describe('Material Design icon name like mdi-sword-cross (optional).'),
    memberIds: z.array(z.number().int().positive()).optional(),
  },
}, async ({ campaignId, name, description, color, icon, memberIds }) => {
  const r = await callApi('/api/groups', { method: 'POST', body: JSON.stringify({ campaignId, name, description, color, icon }) })
  if (!r.ok) return asText(r.body)
  const group = r.body as { id: number }
  let members: unknown = null
  if (memberIds?.length) {
    const m = await callApi(`/api/groups/${group.id}/members`, { method: 'POST', body: JSON.stringify({ entityIds: memberIds }) })
    members = m.body
  }
  return asText({ group: r.body, members })
})

server.registerTool('add_group_members', {
  description: 'Add existing entities to a group (ids from search_entities). Already-present members are ignored.',
  inputSchema: {
    groupId: z.number().int().positive(),
    entityIds: z.array(z.number().int().positive()).min(1),
  },
}, async ({ groupId, entityIds }) => {
  const r = await callApi(`/api/groups/${groupId}/members`, { method: 'POST', body: JSON.stringify({ entityIds }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Maps
// ---------------------------------------------------------------------------

server.registerTool('list_maps', {
  description: 'List the maps of a campaign (id, name, description). Needed for add_map_marker / add_map_area.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/maps?campaignId=${campaignId}`)
  if (!r.ok || !Array.isArray(r.body)) return asText(r.body)
  return asText((r.body as Array<{ id: number, name: string, description: string | null }>).map(m => ({ id: m.id, name: m.name, description: m.description })))
})

server.registerTool('create_map', {
  description: 'Create a campaign map from an image (LOCAL file path or http(s) URL; jpg/png/gif/webp, max 50 MB) – e.g. the region or dungeon map from a module. Afterwards place entities on it with add_map_marker (NPC/item/faction/lore) and add_map_area (locations as circles).',
  inputSchema: {
    campaignId: z.number().int().positive(),
    name: z.string().min(1),
    description: z.string().optional(),
    filePath: z.string().optional(),
    url: z.string().url().optional(),
  },
}, async ({ campaignId, name, description, filePath, url }) => {
  const file = await loadFile({ filePath, url }, IMAGE_EXT, 50 * 1024 * 1024)
  if ('error' in file) return asText({ ok: false, error: file.error })
  const created = await callApi('/api/maps', { method: 'POST', body: JSON.stringify({ campaignId, name, description: description ?? null, image_url: 'placeholder' }) })
  if (!created.ok) return asText(created.body)
  const map = created.body as { id: number }
  const form = new FormData()
  form.append('image', file.blob, file.name)
  const up = await callApiForm(`/api/maps/${map.id}/upload-image`, form)
  if (!up.ok) {
    // Don't leave a map without image behind
    await callApi(`/api/maps/${map.id}`, { method: 'DELETE' })
    return asText({ ok: false, error: up.body })
  }
  return asText({ id: map.id, name, image: (up.body as { image_url?: string }).image_url })
})

server.registerTool('add_map_marker', {
  description: 'Place an existing entity (NPC, item, faction, lore – NOT a location, use add_map_area for those) as a marker on a map. x/y are percentages of the map image (0 = left/top, 100 = right/bottom).',
  inputSchema: {
    mapId: z.number().int().positive(),
    entityId: z.number().int().positive(),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    label: z.string().optional().describe('Optional custom label shown under the marker.'),
    notes: z.string().optional(),
  },
}, async ({ mapId, entityId, x, y, label, notes }) => {
  const r = await callApi(`/api/maps/${mapId}/markers`, { method: 'POST', body: JSON.stringify({ entity_id: entityId, x, y, custom_label: label ?? null, notes: notes ?? null }) })
  return asText(r.body)
})

server.registerTool('add_map_area', {
  description: 'Mark a LOCATION entity as a circle on a map (a town, a forest, a dungeon region). center x/y and radius are percentages of the map width (0-100).',
  inputSchema: {
    mapId: z.number().int().positive(),
    locationId: z.number().int().positive().describe('Id of a Location entity.'),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
    radius: z.number().positive().max(100).default(5),
    color: z.string().optional().describe('Hex colour (optional).'),
  },
}, async ({ mapId, locationId, x, y, radius, color }) => {
  const r = await callApi(`/api/maps/${mapId}/areas`, { method: 'POST', body: JSON.stringify({ location_id: locationId, center_x: x, center_y: y, radius, color: color ?? null }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Encounters
// ---------------------------------------------------------------------------

server.registerTool('list_encounters', {
  description: 'List the encounters (combats) of a campaign with their status. Prepared encounters from a module live here until the DM runs them.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/encounters?campaignId=${campaignId}`)
  if (!r.ok || !Array.isArray(r.body)) return asText(r.body)
  return asText((r.body as Array<{ id: number, name: string, status: string, session_id: number | null }>).map(e => ({ id: e.id, name: e.name, status: e.status, sessionId: e.session_id })))
})

server.registerTool('create_encounter', {
  description: 'Prepare a combat encounter: a name plus participants (existing NPC entity ids – create the monsters/enemies as NPCs first via import_entities). HP per participant is optional. Optionally attach it to a session.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    name: z.string().min(1),
    sessionId: z.number().int().positive().optional(),
    participants: z.array(z.object({
      entityId: z.number().int().positive(),
      maxHp: z.number().int().positive().optional(),
      currentHp: z.number().int().nonnegative().optional(),
    })).optional(),
  },
}, async ({ campaignId, name, sessionId, participants }) => {
  const r = await callApi('/api/encounters', { method: 'POST', body: JSON.stringify({ campaignId, name, session_id: sessionId ?? null }) })
  if (!r.ok) return asText(r.body)
  const encounter = r.body as { id: number }
  let added: unknown = null
  if (participants?.length) {
    const p = await callApi(`/api/encounters/${encounter.id}/participants`, {
      method: 'POST',
      body: JSON.stringify({ participants: participants.map(x => ({ entityId: x.entityId, maxHp: x.maxHp, currentHp: x.currentHp ?? x.maxHp })) }),
    })
    added = p.body
  }
  return asText({ encounter: r.body, participants: added })
})

// ---------------------------------------------------------------------------
// Story Board: clusters of beats, the sparks shelf, the run sheet (next-session tray)
// ---------------------------------------------------------------------------

interface BoardBeat { id: number, cluster_id: number | null, title: string, body: string | null, kind: string, status: string, location_name: string | null, tray_order: number | null, skipped?: boolean, loose?: boolean, run_group?: string | null, run_if?: string | null, played_session_id: number | null, entities: Array<{ id: number, name: string, type: string }> }
interface Board {
  settings: { color_by: string, party_location_id: number | null }
  storylines: Array<{ id: number, name: string, color: number }>
  clusters: Array<{ id: number, storyline_id: number | null, title: string, notes: string | null, heat: string, status: string, side?: boolean, location_name: string | null, quest_name: string | null }>
  beats: BoardBeat[]
}

const beatKinds = z.enum(['scene', 'combat', 'social', 'reveal', 'hook', 'travel'])
const beatStatuses = z.enum(['idea', 'ready', 'played', 'cut'])

function compactBeat(b: BoardBeat) {
  return {
    id: b.id,
    title: b.title,
    kind: b.kind,
    status: b.status,
    ...(b.body ? { body: b.body } : {}),
    ...(b.location_name ? { where: b.location_name } : {}),
    ...(b.entities.length ? { involves: b.entities.map(e => `${e.name} (${e.type} #${e.id})`) } : {}),
    ...(b.tray_order !== null ? { nextSession: true } : {}),
    ...(b.skipped ? { skipped: true } : {}),
    ...(b.loose ? { looseEnd: true } : {}),
    ...(b.run_group ? { runGroup: b.run_group } : {}),
    ...(b.run_if ? { runIf: b.run_if } : {}),
  }
}

server.registerTool('get_story_board', {
  description: 'Read the Story Board of a campaign: storylines, clusters (story threads, each with its beats), the sparks shelf (loose ideas without a cluster), the run sheet (next-session tray), and where the party is. Use it before adding sparks/beats so you link to the right cluster and don\'t duplicate ideas.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/story/board?campaignId=${campaignId}`)
  if (!r.ok) return asText(r.body)
  const b = r.body as Board
  const line = (id: number | null) => b.storylines.find(s => s.id === id)?.name ?? null
  return asText({
    partyLocationId: b.settings.party_location_id,
    storylines: b.storylines.map(s => ({ id: s.id, name: s.name })),
    clusters: b.clusters.map(c => ({
      id: c.id,
      title: c.title,
      storyline: line(c.storyline_id),
      heat: c.heat,
      status: c.status,
      ...(c.side ? { side: true } : {}),
      ...(c.location_name ? { where: c.location_name } : {}),
      ...(c.quest_name ? { quest: c.quest_name } : {}),
      ...(c.notes ? { notes: c.notes } : {}),
      beats: b.beats.filter(x => x.cluster_id === c.id).map(compactBeat),
    })),
    // Ideas, and with looseEnd: true what already happened and still needs an answer
    sparks: b.beats.filter(x => x.cluster_id === null).map(compactBeat),
    nextSession: b.beats.filter(x => x.tray_order !== null).sort((x, y) => x.tray_order! - y.tray_order!).map(x => ({ id: x.id, title: x.title })),
  })
})

server.registerTool('add_story_beat', {
  description: 'Add a beat (scene, combat, reveal, hook …) to the Story Board. Without clusterId it lands on the sparks shelf as a loose idea the DM can drag into a cluster later — use that for ideas, rumors, "what if" moments. entityIds link NPCs/items/places/quests (find ids with search_entities). Show the user what you will add and wait for OK.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    title: z.string().min(1).describe('Short: what happens'),
    body: z.string().optional().describe('Details. Plain text; "## Heading", "- bullet", "**bold**", "Label: text" render formatted.'),
    kind: beatKinds.optional(),
    status: beatStatuses.optional(),
    clusterId: z.number().int().positive().optional().describe('Cluster to put it in (from get_story_board). Omit for the sparks shelf.'),
    locationId: z.number().int().positive().optional().describe('Where it happens (a Location id).'),
    entityIds: z.array(z.number().int().positive()).optional(),
    nextSession: z.boolean().optional().describe('Also put it in the run sheet (next-session tray).'),
    looseEnd: z.boolean().optional().describe('Without a cluster: it already happened and still needs an answer or payoff. Shows on the Loose ends tab instead of with the ideas.'),
  },
}, async ({ campaignId, title, body, kind, status, clusterId, locationId, entityIds, nextSession, looseEnd }) => {
  const r = await callApi('/api/story/beats', {
    method: 'POST',
    body: JSON.stringify({ campaignId, title, body, kind, status, cluster_id: clusterId, location_id: locationId, entity_ids: entityIds, in_tray: nextSession, loose: looseEnd }),
  })
  return asText(r.ok ? compactBeat(r.body as BoardBeat) : r.body)
})

server.registerTool('update_story_beat', {
  description: 'Change a beat: edit text, move it to another cluster (clusterId null = back to the sparks shelf), add/remove it from the run sheet (next-session tray), or log it as played in a session (playedSessionId → status "played", leaves the tray). entityIds REPLACES the linked entries. Get ids from get_story_board / list_sessions.',
  inputSchema: {
    beatId: z.number().int().positive(),
    title: z.string().optional(),
    body: z.string().optional(),
    kind: beatKinds.optional(),
    status: beatStatuses.optional(),
    clusterId: z.number().int().positive().nullable().optional(),
    locationId: z.number().int().positive().nullable().optional(),
    entityIds: z.array(z.number().int().positive()).optional(),
    nextSession: z.boolean().optional(),
    runGroup: z.enum(['main', 'maybe', 'place']).nullable().optional().describe('Its part of the run sheet: main = what happens (numbered), maybe = only if something happens first (see runIf), place = somewhere to wander into. null = the app works it out from the title.'),
    runIf: z.string().nullable().optional().describe('For a maybe: the condition, as shown on its label, e.g. "If they go"'),
    skipped: z.boolean().optional().describe('Skip this scene for now: it stays in its place on the next-session list, greyed out'),
    looseEnd: z.boolean().optional().describe('Without a cluster: true = it already happened and still needs an answer (Loose ends tab), false = an idea'),
    playedSessionId: z.number().int().positive().optional(),
  },
}, async ({ looseEnd, beatId, clusterId, locationId, entityIds, nextSession, playedSessionId, runGroup, runIf, ...rest }) => {
  const changes: Record<string, unknown> = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined))
  if (clusterId !== undefined) changes.cluster_id = clusterId
  if (locationId !== undefined) changes.location_id = locationId
  if (entityIds !== undefined) changes.entity_ids = entityIds
  if (looseEnd !== undefined) changes.loose = looseEnd
  if (runGroup !== undefined) changes.run_group = runGroup
  if (runIf !== undefined) changes.run_if = runIf
  if (nextSession !== undefined) changes.in_tray = nextSession
  if (playedSessionId !== undefined) changes.played_session_id = playedSessionId
  const r = await callApi(`/api/story/beats/${beatId}`, { method: 'PATCH', body: JSON.stringify(changes) })
  return asText(r.ok ? compactBeat(r.body as BoardBeat) : r.body)
})

server.registerTool('create_story_cluster', {
  description: 'Create a cluster on the Story Board: one thread of the story (a plot, a place, a mystery) that beats get grouped into. storyline is a name — an existing storyline is reused, a new one is created (it gets its own color).',
  inputSchema: {
    campaignId: z.number().int().positive(),
    title: z.string().min(1),
    storyline: z.string().optional(),
    heat: z.enum(['cold', 'warm', 'hot']).optional().describe('How pressing it is right now'),
    status: z.enum(['active', 'dormant', 'resolved']).optional(),
    notes: z.string().optional(),
    locationId: z.number().int().positive().optional(),
    questId: z.number().int().positive().optional(),
    side: z.boolean().optional().describe('A smaller side story; main stories show big on the board'),
    entityIds: z.array(z.number().int().positive()).optional().describe('Entries involved in the whole cluster; new beats in it start with these'),
  },
}, async ({ campaignId, title, storyline, heat, status, notes, locationId, questId, side, entityIds }) => {
  let storylineId: number | undefined
  if (storyline) {
    const b = await callApi(`/api/story/board?campaignId=${campaignId}`)
    if (!b.ok) return asText(b.body)
    const existing = (b.body as Board).storylines.find(s => s.name.toLowerCase() === storyline.toLowerCase())
    if (existing) storylineId = existing.id
    else {
      const c = await callApi('/api/story/storylines', { method: 'POST', body: JSON.stringify({ campaignId, name: storyline }) })
      if (!c.ok) return asText(c.body)
      storylineId = (c.body as { id: number }).id
    }
  }
  const r = await callApi('/api/story/clusters', {
    method: 'POST',
    body: JSON.stringify({ campaignId, title, storyline_id: storylineId, heat, status, notes, location_id: locationId, quest_id: questId, side, entity_ids: entityIds }),
  })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Quests
// ---------------------------------------------------------------------------

const questStatuses = z.enum(['rumor', 'active', 'completed', 'failed'])
const objectiveSchema = z.object({ text: z.string(), done: z.boolean().optional(), missed: z.boolean().optional().describe('It can no longer be done'), why: z.string().optional().describe('Why it was missed') })

server.registerTool('list_quests', {
  description: 'List the quests of a campaign with status (rumor/active/completed/failed), giver, place, reward and objectives.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/quests?campaignId=${campaignId}`)
  return asText(r.body)
})

server.registerTool('create_quest', {
  description: 'Create a quest on the quest board. giverId = the NPC (or faction/player) who gives it, locationId = where it happens (find ids with search_entities). Show the user what you will add and wait for OK.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    name: z.string().min(1),
    description: z.string().optional(),
    status: questStatuses.optional(),
    giverId: z.number().int().positive().optional(),
    locationId: z.number().int().positive().optional(),
    reward: z.string().optional(),
    objectives: z.array(objectiveSchema).optional(),
    involvedIds: z.array(z.number().int().positive()).optional().describe('Other NPCs, places, items, factions… involved in the quest (shown as connections).'),
    giverIds: z.array(z.number().int().positive()).optional().describe('Several quest givers (REPLACES the list; the first counts as the main one). Use instead of giverId.'),
    giverHidden: z.boolean().optional().describe('Players don\'t know who is behind it yet — shown as "Unknown to players".'),
    importance: z.enum(['major', 'minor']).optional(),
    optional: z.boolean().optional(),
  },
}, async ({ campaignId, giverId, locationId, involvedIds, giverIds, giverHidden, ...rest }) => {
  const r = await callApi('/api/quests', { method: 'POST', body: JSON.stringify({ campaignId, ...rest, giver_id: giverId, giver_ids: giverIds, giver_hidden: giverHidden, location_id: locationId, involved_ids: involvedIds }) })
  return asText(r.body)
})

server.registerTool('update_quest', {
  description: 'Edit a quest: move it along (status), tick objectives off or mark them missed, change giver/place/reward. objectives REPLACES the list — read it with list_quests first and send the full updated list.',
  inputSchema: {
    questId: z.number().int().positive(),
    name: z.string().optional(),
    description: z.string().optional(),
    status: questStatuses.optional(),
    giverId: z.number().int().positive().nullable().optional(),
    locationId: z.number().int().positive().nullable().optional(),
    reward: z.string().optional(),
    objectives: z.array(objectiveSchema).optional(),
    involvedIds: z.array(z.number().int().positive()).optional().describe('REPLACES the entries involved in the quest.'),
    giverIds: z.array(z.number().int().positive()).optional().describe('Several quest givers (REPLACES the list; the first counts as the main one). Use instead of giverId.'),
    giverHidden: z.boolean().optional().describe('Players don\'t know who is behind it yet — shown as "Unknown to players".'),
    importance: z.enum(['major', 'minor']).optional(),
    optional: z.boolean().optional(),
  },
}, async ({ questId, giverId, locationId, involvedIds, giverIds, giverHidden, ...rest }) => {
  const changes: Record<string, unknown> = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined))
  if (giverIds !== undefined) changes.giver_ids = giverIds
  if (giverHidden !== undefined) changes.giver_hidden = giverHidden
  if (involvedIds !== undefined) changes.involved_ids = involvedIds
  if (giverId !== undefined) changes.giver_id = giverId
  if (locationId !== undefined) changes.location_id = locationId
  const r = await callApi(`/api/quests/${questId}`, { method: 'PATCH', body: JSON.stringify(changes) })
  return asText(r.body)
})

const mapKind = z.enum(['quest', 'cluster', 'beat'])

server.registerTool('get_story_map', {
  description: 'The story map: cards (quests, clusters, beats — kind + ref_id = the quest/cluster/beat id, act = 1-based act or null) and arrows between them ("from leads to to", label = condition like "if they break in"). Act names are in get_story_board settings.acts (null = Act 1–3).',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/story/map?campaignId=${campaignId}`)
  return asText(r.body)
})

server.registerTool('connect_story_items', {
  description: 'Draw a line on the story map: kind "leads" (default) = solid arrow, one quest/cluster/beat opens up another; kind "related" = dotted line, connected in any order (open-world overlap). Optional condition label ("if they side with Evander"). Puts either card on the map first if it is not there yet (act sets which act new cards go in). Show the user what you will connect and wait for OK.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    from: z.object({ kind: mapKind, id: z.number().int().positive() }),
    to: z.object({ kind: mapKind, id: z.number().int().positive() }),
    label: z.string().optional(),
    kind: z.enum(['leads', 'related']).optional(),
    act: z.number().int().positive().optional(),
  },
}, async ({ campaignId, from, to, label, kind, act }) => {
  const m = await callApi(`/api/story/map?campaignId=${campaignId}`)
  if (!m.ok) return asText(m.body)
  const nodes = (m.body as { nodes: Array<{ id: number, kind: string, ref_id: number, x: number, y: number }> }).nodes
  const place = async (item: { kind: string, id: number }, dx: number) => {
    const found = nodes.find(n => n.kind === item.kind && n.ref_id === item.id)
    if (found) return found.id
    const maxX = Math.max(0, ...nodes.map(n => n.x))
    const r = await callApi('/api/story/map/nodes', { method: 'POST', body: JSON.stringify({ campaignId, kind: item.kind, ref_id: item.id, x: maxX + dx, y: 0, act }) })
    if (!r.ok) throw new Error(JSON.stringify(r.body))
    const node = r.body as { id: number, kind: string, ref_id: number, x: number, y: number }
    nodes.push(node)
    return node.id
  }
  try {
    const a = await place(from, 300)
    const b = await place(to, 600)
    const r = await callApi('/api/story/map/edges', { method: 'POST', body: JSON.stringify({ campaignId, from_node: a, to_node: b, label, kind }) })
    return asText(r.body)
  }
  catch (e) {
    return asText({ error: String(e instanceof Error ? e.message : e) })
  }
})

server.registerTool('get_reputation', {
  description: 'How NPCs, factions and places feel about the party: tracks (points + tier word; player_id 0 = the whole party, else a split-off player; kind rep or notoriety) and the NPCs the party has met. Pass subjectId for one entry; add withLog for its history.',
  inputSchema: { campaignId: z.number().int().positive(), subjectId: z.number().int().positive().optional(), withLog: z.boolean().optional() },
}, async ({ campaignId, subjectId, withLog }) => {
  const r = await callApi(`/api/reputation?campaignId=${campaignId}${subjectId ? `&subjectId=${subjectId}` : ''}`)
  if (!r.ok || !subjectId || !withLog) return asText(r.body)
  const log = await callApi(`/api/reputation/events?campaignId=${campaignId}&subjectId=${subjectId}`)
  return asText({ ...(r.body as object), log: log.body })
})

server.registerTool('log_reputation', {
  description: 'Log something the party did that changes how an NPC, faction or place feels about them. Presets: small +1, help +3, big +5, life +10, rude -1, trouble -3, betrayal -5, unforgivable -10 (notoriety with a place\'s guard: petty +1, crime +2, serious +3, outrage +5). ripple=true also moves the NPC\'s faction and city / a faction\'s allies and rivals by the suggested share. Show the user what you will log and wait for OK.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    subjectId: z.number().int().positive(),
    delta: z.number().int(),
    reason: z.string().optional(),
    preset: z.string().optional(),
    playerId: z.number().int().positive().optional().describe('Only toward this player (their own sub-tracker)'),
    kind: z.enum(['rep', 'notoriety']).optional(),
    ripple: z.boolean().optional(),
  },
}, async ({ campaignId, subjectId, delta, reason, preset, playerId, kind, ripple }) => {
  let ripples: unknown[] = []
  if (ripple && !playerId && kind !== 'notoriety') {
    const s = await callApi(`/api/reputation/ripples?campaignId=${campaignId}&subjectId=${subjectId}&delta=${delta}`)
    if (s.ok) ripples = (s.body as Array<{ subject_id: number, delta: number }>).map(x => ({ subject_id: x.subject_id, delta: x.delta }))
  }
  const r = await callApi('/api/reputation/events', { method: 'POST', body: JSON.stringify({ campaignId, subject_id: subjectId, delta, reason, preset, player_id: playerId, kind, ripples }) })
  return asText(r.body)
})

server.registerTool('advance_world', {
  description: 'Advance the world between sessions: each active faction plan has a 50% chance to tick forward (a full clock comes to a head), notoriety cools by 1, and rumors land as sparks on the Story Board. Ask the user first.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi('/api/reputation/advance', { method: 'POST', body: JSON.stringify({ campaignId }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// The wider world: faction agendas (clocks) and dated world events
// ---------------------------------------------------------------------------

server.registerTool('list_faction_agendas', {
  description: 'List what each faction is working towards: goal, next step and a progress clock (filled / size).',
  inputSchema: { campaignId: z.number().int().positive(), factionId: z.number().int().positive().optional() },
}, async ({ campaignId, factionId }) => {
  const r = await callApi(`/api/story/agendas?campaignId=${campaignId}${factionId ? `&factionId=${factionId}` : ''}`)
  return asText(r.body)
})

server.registerTool('save_faction_agenda', {
  description: 'Create a faction agenda (pass factionId + goal) or change one (pass agendaId): advance its clock (clockFilled), set the next step, or mark it achieved/foiled. moves: things they could do next, offered in the world turn (ticks = how far the clock goes, -3 to 3; replaces the list). Clock sizes: 4, 6, 8, 10 or 12.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    agendaId: z.number().int().positive().optional(),
    factionId: z.number().int().positive().optional(),
    goal: z.string().optional(),
    nextStep: z.string().optional(),
    clockSize: z.number().int().optional(),
    clockFilled: z.number().int().nonnegative().optional(),
    status: z.enum(['active', 'achieved', 'foiled']).optional(),
    moves: z.array(z.object({ text: z.string(), ticks: z.number().int().min(-3).max(3) })).optional(),
  },
}, async ({ campaignId, agendaId, factionId, goal, nextStep, clockSize, clockFilled, status, moves }) => {
  const body = Object.fromEntries(Object.entries({ moves, goal, next_step: nextStep, clock_size: clockSize, clock_filled: clockFilled, status }).filter(([, v]) => v !== undefined))
  const r = agendaId
    ? await callApi(`/api/story/agendas/${agendaId}`, { method: 'PATCH', body: JSON.stringify(body) })
    : await callApi('/api/story/agendas', { method: 'POST', body: JSON.stringify({ campaignId, faction_id: factionId, ...body }) })
  return asText(r.body)
})

server.registerTool('list_clocks', {
  description: 'List standalone clocks: scene or session timers that belong to no faction (e.g. "Air runs out", 6 segments). Each has label, clock_filled / clock_size, the beat it is tied to (beat_id, beat_title) and cleared (put away after play). Faction clocks are agendas: see list_faction_agendas.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/story/clocks?campaignId=${campaignId}`)
  return asText(r.body)
})

server.registerTool('save_clock', {
  description: 'Create a standalone clock with no faction (pass label; clockSize 4, 6, 8, 10 or 12; optional beatId to show it beside that beat in the run sheet) or change one (pass clockId): tick it (+/- segments), set clockFilled, rename, relink (beatId, 0 = unlink), clear it after play (cleared: true; false brings it back). deleteClock: true removes it for good.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    clockId: z.number().int().positive().optional(),
    label: z.string().optional(),
    note: z.string().optional(),
    clockSize: z.number().int().optional(),
    clockFilled: z.number().int().nonnegative().optional(),
    tick: z.number().int().optional(),
    beatId: z.number().int().nonnegative().optional(),
    cleared: z.boolean().optional(),
    deleteClock: z.boolean().optional(),
  },
}, async ({ campaignId, clockId, label, note, clockSize, clockFilled, tick, beatId, cleared, deleteClock }) => {
  if (deleteClock && clockId) return asText((await callApi(`/api/story/clocks/${clockId}`, { method: 'DELETE' })).body)
  const body = Object.fromEntries(Object.entries({ label, note, clock_size: clockSize, clock_filled: clockFilled, tick, beat_id: beatId === 0 ? null : beatId, cleared }).filter(([, v]) => v !== undefined))
  const r = clockId
    ? await callApi(`/api/story/clocks/${clockId}`, { method: 'PATCH', body: JSON.stringify(body) })
    : await callApi('/api/story/clocks', { method: 'POST', body: JSON.stringify({ campaignId, ...body }) })
  return asText(r.body)
})

server.registerTool('add_world_event', {
  description: 'Put a dated world event on the in-game calendar (shows on the Story Board\'s World tab and in the calendar): something that happens in the world whether or not the party is there. month is the month number (1 = first month of the campaign calendar). entityIds link who/what is involved.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    title: z.string().min(1),
    description: z.string().optional(),
    year: z.number().int().optional(),
    month: z.number().int().positive(),
    day: z.number().int().positive(),
    entityIds: z.array(z.number().int().positive()).optional(),
  },
}, async ({ campaignId, ...event }) => {
  const r = await callApi('/api/calendar/events', { method: 'POST', body: JSON.stringify({ campaignId, ...event, eventType: 'world' }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Reference data: custom classes and races
// ---------------------------------------------------------------------------

server.registerTool('list_classes', {
  description: 'List every class DM Hero knows (built-in and custom). Custom classes have key null; NPC class metadata accepts their English name.',
}, async () => {
  const r = await callApi('/api/classes')
  if (!r.ok || !Array.isArray(r.body)) return asText(r.body)
  return asText((r.body as Array<{ id: number, key: string | null, name: string, name_en: string | null, description: string | null }>)
    .map(c => ({ id: c.id, key: c.key, name: c.name_en || c.name, custom: !c.key, description: c.description })))
})

server.registerTool('create_class', {
  description: 'Add a custom class to DM Hero (global, all campaigns). Pass the English name; nameDe is the German name (use the English one if there is none). Ship jobs like Captain are NOT classes — use the ship_role metadata field for those.',
  inputSchema: {
    name: z.string().min(1),
    nameDe: z.string().optional(),
    description: z.string().optional(),
  },
}, async ({ name, nameDe, description }) => {
  const r = await callApi('/api/classes', { method: 'POST', body: JSON.stringify({ name, name_en: name, name_de: nameDe || name, description }) })
  return asText(r.body)
})

server.registerTool('list_races', {
  description: 'List every race DM Hero knows (built-in and custom).',
}, async () => {
  const r = await callApi('/api/races')
  if (!r.ok || !Array.isArray(r.body)) return asText(r.body)
  return asText((r.body as Array<{ id: number, key: string | null, name: string, name_en: string | null }>)
    .map(c => ({ id: c.id, key: c.key, name: c.name_en || c.name, custom: !c.key })))
})

server.registerTool('create_race', {
  description: 'Add a custom race to DM Hero (global, all campaigns). Pass the English name; nameDe is the German name (use the English one if there is none).',
  inputSchema: {
    name: z.string().min(1),
    nameDe: z.string().optional(),
    description: z.string().optional(),
  },
}, async ({ name, nameDe, description }) => {
  const r = await callApi('/api/races', { method: 'POST', body: JSON.stringify({ name, name_en: name, name_de: nameDe || name, description }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// DM Screen (pinned rules reference in the side panel)
// ---------------------------------------------------------------------------

server.registerTool('list_dm_screen', {
  description: 'Read the DM Screen sections of a campaign (id, title, icon, markdown body). Check this before adding a section so you don\'t duplicate one.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => {
  const r = await callApi(`/api/dashboard/reference?campaignId=${campaignId}`)
  return asText(r.body)
})

server.registerTool('save_dm_screen_section', {
  description: 'Add a DM Screen section (no sectionId) or change one (sectionId). body is markdown; keep it short and scannable — headings, bullets, small tables. icon is an mdi icon name, e.g. "mdi-ferry".',
  inputSchema: {
    campaignId: z.number().int().positive(),
    sectionId: z.number().int().positive().optional(),
    title: z.string().min(1).optional(),
    body: z.string().optional(),
    icon: z.string().optional(),
  },
}, async ({ campaignId, sectionId, title, body, icon }) => {
  const r = sectionId
    ? await callApi(`/api/dashboard/reference/${sectionId}`, { method: 'PATCH', body: JSON.stringify({ title, body, icon }) })
    : await callApi('/api/dashboard/reference', { method: 'POST', body: JSON.stringify({ campaignId, title, body, icon }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Player board: what players see on the stream where the map is
// ---------------------------------------------------------------------------

server.registerTool('get_player_boards', {
  description: 'Read the player boards: boards, cards (board_id null = On deck, only the DM sees those), strings between cards, and live = what is on the stream right now (null = the map).',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => asText((await callApi(`/api/player-board?campaignId=${campaignId}`)).body))

server.registerTool('save_player_board_card', {
  description: 'Add a card to a player board or change one. New cards go On deck unless boardId is given; players see a board that is live at once, so put cards on a live board only when the DM asked for it. Only the picture shows at first: turn show_name, show_info or show_amount on only when the DM wants it revealed. kind: photo (entity_id or image), note (title = its text), money (amount), wanted or missing (a poster: entity_id, amount = the reward, info = last seen on a missing one).',
  inputSchema: {
    campaignId: z.number().int().positive(),
    cardId: z.number().int().positive().optional(),
    boardId: z.number().int().positive().nullable().optional().describe('null = On deck'),
    kind: z.enum(['photo', 'note', 'money', 'wanted', 'missing']).optional().describe('An existing photo or poster can change between photo, wanted and missing'),
    entity_id: z.number().int().positive().optional(),
    title: z.string().max(1000).optional(),
    info: z.string().max(400).optional(),
    amount: z.string().max(60).optional(),
    caption: z.string().max(200).optional().describe('The DM\'s own words under the picture; players see them at once, so never put a hidden name here'),
    head: z.string().max(40).optional().describe('A poster\'s own headline instead of WANTED or MISSING'),
    stamp: z.string().max(20).optional().describe('Across a poster, such as FOUND or CAUGHT; empty = none'),
    pin: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().describe('Color of the pin'),
    no_pin: z.boolean().optional().describe('A photo without its pin'),
    no_paper: z.boolean().optional().describe('A photo without the paper behind it: for a cutout with a see-through background'),
    show_picture: z.boolean().optional(),
    show_name: z.boolean().optional(),
    show_info: z.boolean().optional(),
    show_amount: z.boolean().optional(),
    only_me: z.boolean().optional().describe('Stays on the board but players never see it'),
  },
}, async ({ campaignId, cardId, boardId, ...fields }) => {
  const body = JSON.stringify({ campaignId, ...given(fields), ...(boardId === undefined ? {} : { board_id: boardId }) })
  return asText((cardId
    ? await callApi(`/api/player-board/cards/${cardId}`, { method: 'PATCH', body })
    : await callApi('/api/player-board/cards', { method: 'POST', body })).body)
})

server.registerTool('save_companion', {
  description: 'Put a companion, pet or summon beside a champion on the party bar and the stream (picture only there), or change one. New: playerId plus entity_id (an NPC) or a name. Existing: companionId (from GET /api/players/status, companions). out = with them right now, players see it at once.',
  inputSchema: {
    companionId: z.number().int().positive().optional(),
    playerId: z.number().int().positive().optional(),
    entity_id: z.number().int().positive().optional(),
    name: z.string().max(80).optional(),
    out: z.boolean().optional(),
  },
}, async ({ companionId, playerId, entity_id, ...fields }) => asText((companionId
  ? await callApi(`/api/companions/${companionId}`, { method: 'PATCH', body: JSON.stringify(given(fields)) })
  : await callApi('/api/companions', { method: 'POST', body: JSON.stringify(given({ player_id: playerId, entity_id, ...fields })) })).body))

// ---------------------------------------------------------------------------
// Tonight page, people cards, "not yet" notes, table rulings
// ---------------------------------------------------------------------------

const given = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined))

server.registerTool('get_tonight', {
  description: 'Read the Tonight page: its boxes (id, kind, title, body, color, side = narrow column, sort_order), lastScene (the last session number with a scene of theirs, per champion; null = none logged), whereabouts (person → place) and which places have a map pin or shop stock. Scenes come from the next-session list: see get_story_board.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => asText((await callApi(`/api/tonight?campaignId=${campaignId}`)).body))

server.registerTool('save_tonight_box', {
  description: 'Add a box to the Tonight page (no boxId; kind required) or change one (boxId): title, body (the DM\'s own notes; same text format as scenes), color (#rrggbb), side, collapsed. deleteBox: true removes it; its scenes stay in the session. The DM arranges this page by hand: only add, move or remove boxes when asked.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    boxId: z.number().int().positive().optional(),
    kind: z.enum(['text', 'champions', 'scenes', 'people', 'places', 'notyet', 'ready', 'clocks', 'rulings', 'decisions', 'harvest']).optional(),
    title: z.string().optional(),
    body: z.string().optional(),
    color: z.string().optional(),
    side: z.boolean().optional(),
    collapsed: z.boolean().optional(),
    deleteBox: z.boolean().optional(),
  },
}, async ({ campaignId, boxId, deleteBox, ...fields }) => {
  if (deleteBox && boxId) return asText((await callApi(`/api/tonight/blocks/${boxId}`, { method: 'DELETE' })).body)
  const r = boxId
    ? await callApi(`/api/tonight/blocks/${boxId}`, { method: 'PATCH', body: JSON.stringify(given(fields)) })
    : await callApi('/api/tonight/blocks', { method: 'POST', body: JSON.stringify({ campaignId, ...given(fields) }) })
  return asText(r.body)
})

server.registerTool('arrange_tonight', {
  description: 'Set the order of the Tonight boxes (main = wide column, side = narrow column, both lists of box ids) and/or move one scene into a scene list (beatId + boxId). Does not change the session order.',
  inputSchema: {
    main: z.array(z.number().int().positive()).optional(),
    side: z.array(z.number().int().positive()).optional(),
    beatId: z.number().int().positive().optional(),
    boxId: z.number().int().positive().optional(),
  },
}, async ({ main, side, beatId, boxId }) => {
  const done: unknown[] = []
  if (main || side) done.push((await callApi('/api/tonight/order', { method: 'POST', body: JSON.stringify(given({ main, side })) })).body)
  if (beatId) done.push((await callApi('/api/tonight/place', { method: 'POST', body: JSON.stringify({ beatId, blockId: boxId ?? null }) })).body)
  return asText(done)
})

// --- the bigger world: boards, secrets, marks, decisions, improv notes, books ---

/** Add (no id), change (id) or remove (id + remove) one row of /api/world/<list> */
async function saveWorldRow(list: string, id: number | undefined, remove: boolean | undefined, body: Record<string, unknown>) {
  if (id && remove) return asText((await callApi(`/api/world/${list}/${id}`, { method: 'DELETE' })).body)
  return asText((await callApi(`/api/world/${list}${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(given(body)) })).body)
}

server.registerTool('get_world', {
  description: 'Read the DM\'s own boards (e.g. a wanted board) with their cards, the hubs (cities, towns and ships the party can spend a session in: place, map, house rules, which locations are inside each), secrets with their clues, marks (idea / canon / locked), open decisions, improv notes, gods, champion paths and goals, holds, veils and songs. Treat "idea" as not true yet. Anything locked can\'t be changed from here.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => asText((await callApi(`/api/world?campaignId=${campaignId}`)).body))

server.registerTool('save_board', {
  description: 'Add one of the DM\'s own boards as a tab on the Story page (name) or change one (boardId): icon (mdi-…), color (#rrggbb), forPlayers (the stream page may show it). remove: true deletes the board and its cards; only when asked.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    boardId: z.number().int().positive().optional(),
    name: z.string().optional(),
    icon: z.string().optional(),
    color: z.string().optional(),
    forPlayers: z.boolean().optional(),
    remove: z.boolean().optional(),
  },
}, async ({ campaignId, boardId, remove, forPlayers, ...f }) => saveWorldRow('boards', boardId, remove, { campaignId, ...f, for_players: forPlayers }))

server.registerTool('save_board_card', {
  description: 'Pin a card to a board (boardId + title) or change one (cardId): body, reward, state open/taken/done, entityId (its picture shows on the card). On a board for players, write only what the characters could read.',
  inputSchema: {
    boardId: z.number().int().positive().optional(),
    cardId: z.number().int().positive().optional(),
    title: z.string().optional(),
    body: z.string().optional(),
    reward: z.string().optional(),
    state: z.enum(['open', 'taken', 'done']).optional(),
    entityId: z.number().int().positive().nullable().optional(),
    remove: z.boolean().optional(),
  },
}, async ({ boardId, cardId, remove, entityId, ...f }) => saveWorldRow('cards', cardId, remove, { ...f, board_id: boardId, entity_id: entityId }))

server.registerTool('save_secret', {
  description: 'Add a secret (title) or change one (secretId): truth (what\'s really going on), cover (what people believe), needed (clues found before the reveal is earned), clues (text, found, beat_id = the scene it can be found in; replaces the list), knows (who knows which part; replaces the list), near (player id → 0 no idea, 1 hint, 2 close, 3 knows), entityIds it\'s about, revealed. Scenes holding an unfound clue warn the DM.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    secretId: z.number().int().positive().optional(),
    title: z.string().optional(),
    truth: z.string().optional(),
    cover: z.string().optional(),
    needed: z.number().int().min(0).optional(),
    clues: z.array(z.object({ text: z.string(), found: z.boolean().optional(), beat_id: z.number().int().positive().nullable().optional() })).optional(),
    knows: z.array(z.object({ entity_id: z.number().int().positive().nullable().optional(), name: z.string().optional(), what: z.string().optional() })).optional(),
    near: z.record(z.number().int().min(0).max(3)).optional(),
    entityIds: z.array(z.number().int().positive()).optional(),
    revealed: z.boolean().optional(),
    remove: z.boolean().optional(),
  },
}, async ({ campaignId, secretId, remove, entityIds, ...f }) => saveWorldRow('truths', secretId, remove, { campaignId, ...f, entity_ids: entityIds }))

server.registerTool('mark_canon', {
  description: 'Mark an entry, scene (beat), cluster or secret (truth) as idea (brainstormed, not true yet), canon (true) or locked (true, and only the DM can change it), with where it was settled in source, e.g. "Session 8". state "none" takes the mark off. Only lock when the DM says it\'s locked; a locked thing can only be unlocked in the app.',
  inputSchema: {
    target: z.enum(['entity', 'beat', 'cluster', 'truth']),
    id: z.number().int().positive(),
    state: z.enum(['none', 'idea', 'canon', 'locked']),
    source: z.string().optional(),
  },
}, async ({ target, id, state, source }) => asText((await callApi('/api/world/marks', { method: 'PUT', body: JSON.stringify({ target, id, state: state === 'none' ? null : state, source }) })).body))

server.registerTool('save_decision', {
  description: 'Put a question in front of the DM (question, 2-4 short options, entityId it\'s about) or change one (decisionId): answer + state done, or state later. Use it for open questions instead of guessing.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    decisionId: z.number().int().positive().optional(),
    question: z.string().optional(),
    options: z.array(z.string()).optional(),
    answer: z.string().optional(),
    state: z.enum(['open', 'later', 'done']).optional(),
    entityId: z.number().int().positive().nullable().optional(),
    remove: z.boolean().optional(),
  },
}, async ({ campaignId, decisionId, remove, entityId, ...f }) => saveWorldRow('decisions', decisionId, remove, { campaignId, ...f, entity_id: entityId }))

server.registerTool('save_improv_note', {
  description: 'Add something the DM made up at the table, one fact each (text, sessionId, entityId it\'s about), for them to keep, change or toss: kind new (made up), changed (different from the notes) or clash (contradicts something: say what in the text). Good to do from a session transcript. The DM sorts them; don\'t set state unless asked.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    noteId: z.number().int().positive().optional(),
    text: z.string().optional(),
    kind: z.enum(['new', 'changed', 'clash']).optional(),
    state: z.enum(['new', 'kept', 'tossed']).optional(),
    sessionId: z.number().int().positive().nullable().optional(),
    entityId: z.number().int().positive().nullable().optional(),
    remove: z.boolean().optional(),
  },
}, async ({ campaignId, noteId, remove, sessionId, entityId, ...f }) => saveWorldRow('harvest', noteId, remove, { campaignId, ...f, session_id: sessionId, entity_id: entityId }))

server.registerTool('save_god', {
  description: 'Add a god (name) or change one (godId): domain (what they are the god of, a few words, shown under the name), wants (what they are after, short), color (#rrggbb), icon (a game-icons.net name such as "big-wave"), entityId of the entry about them. Their own symbol image is added by the DM in the app. get_world lists gods, champion paths, goals, holds, veils and songs.',
  inputSchema: {
    campaignId: z.number().int().positive(),
    godId: z.number().int().positive().optional(),
    name: z.string().optional(),
    domain: z.string().max(80).optional(),
    wants: z.string().max(4000).optional(),
    color: z.string().optional(),
    icon: z.string().optional(),
    entityId: z.number().int().positive().nullable().optional(),
    remove: z.boolean().optional(),
  },
}, async ({ campaignId, godId, remove, entityId, ...f }) => saveWorldRow('gods', godId, remove, { campaignId, ...f, entity_id: entityId }))

server.registerTool('save_champion_path', {
  description: 'A champion\'s track with their god (playerId = the player character\'s entity id): godId, covered (the champion doesn\'t know who it is), steps (id + name + loud: 0 silence, 1 a sign, 2 a dream, 3 a voice; replaces the list, so send each step\'s id back or its clues lose it; the last step is being a champion again; why = what the step is for, ends = the ways it could be resolved, both markdown and kept when left out), at (how many steps are done; they\'re working on the next one). The DM names the steps and decides when someone moves: suggest a move, and only save it once they say yes.',
  inputSchema: {
    playerId: z.number().int().positive(),
    godId: z.number().int().positive().nullable().optional(),
    covered: z.boolean().optional(),
    steps: z.array(z.object({ id: z.number().int().positive().optional(), name: z.string(), loud: z.number().int().min(0).max(3), why: z.string().optional(), ends: z.string().optional() })).max(12).optional(),
    at: z.number().int().min(0).optional(),
  },
}, async ({ playerId, godId, ...f }) => asText((await callApi('/api/world/paths', { method: 'PUT', body: JSON.stringify(given({ ...f, player_id: playerId, god_id: godId })) })).body))

server.registerTool('save_champion_goal', {
  description: 'Something a champion is after (playerId + title), or change one (goalId): why (why it matters and how it ties to their god, markdown), ends (the ways it could end, markdown), done, ways = the clues: four to six ways to get there, of different kinds (kind person / place / record / sign / dream / roll; text; state open / hinted / used / closed; entity_id of the person or place, so it shows when the party is near; step = the id of the step on their track it helps with, null = any time; why it matters, tells = what it gives away, notes, all markdown; place_id = where it can be found; links = entity ids and beats = scene ids it has to do with; replaces the list, so send all of them with their id; what a clue leaves out stays as it was).',
  inputSchema: {
    campaignId: z.number().int().positive(),
    goalId: z.number().int().positive().optional(),
    playerId: z.number().int().positive().optional(),
    title: z.string().optional(),
    done: z.boolean().optional(),
    why: z.string().optional(),
    ends: z.string().optional(),
    ways: z.array(z.object({
      id: z.number().int().positive().optional(),
      kind: z.enum(['person', 'place', 'record', 'sign', 'dream', 'roll']),
      text: z.string(),
      state: z.enum(['open', 'hinted', 'used', 'closed']).optional(),
      entity_id: z.number().int().positive().nullable().optional(),
      step: z.number().int().positive().nullable().optional(),
      why: z.string().optional(),
      tells: z.string().optional(),
      notes: z.string().optional(),
      place_id: z.number().int().positive().nullable().optional(),
      links: z.array(z.number().int().positive()).optional(),
      beats: z.array(z.number().int().positive()).optional(),
    })).max(40).optional(),
    remove: z.boolean().optional(),
  },
}, async ({ campaignId, goalId, playerId, remove, ...f }) => saveWorldRow('goals', goalId, remove, { campaignId, ...f, player_id: playerId }))

server.registerTool('set_god_hold', {
  description: 'How strong a god\'s hold is on a place, person or anything else (entityId): strength 0 none, 1 a touch, 2 firm, 3 theirs; secret when nobody knows.',
  inputSchema: {
    godId: z.number().int().positive(),
    entityId: z.number().int().positive(),
    strength: z.number().int().min(0).max(3),
    secret: z.boolean().optional(),
  },
}, async ({ godId, entityId, strength, secret }) => asText((await callApi('/api/world/holds', { method: 'PUT', body: JSON.stringify(given({ god_id: godId, entity_id: entityId, strength, secret })) })).body))

server.registerTool('set_veil', {
  description: 'How thin the veil is at a location: 0 whole, 1 worn, 2 thin, 3 torn (gods are one step louder at 2 and 3), or null to go by the place around it.',
  inputSchema: { locationId: z.number().int().positive(), thin: z.number().int().min(0).max(3).nullable() },
}, async ({ locationId, thin }) => asText((await callApi('/api/world/veils', { method: 'PUT', body: JSON.stringify({ entity_id: locationId, thin }) })).body))

server.registerTool('save_song', {
  description: 'Add a song (title) or change one (songId): words (a chord goes in front of the word it falls on: "[G]Down by the [Em]water"), link to a recording, entityIds of who sings it and where it\'s heard (replaces the list).',
  inputSchema: {
    campaignId: z.number().int().positive(),
    songId: z.number().int().positive().optional(),
    title: z.string().optional(),
    words: z.string().optional(),
    link: z.string().optional(),
    entityIds: z.array(z.number().int().positive()).optional(),
    remove: z.boolean().optional(),
  },
}, async ({ campaignId, songId, remove, entityIds, ...f }) => saveWorldRow('songs', songId, remove, { campaignId, ...f, entity_ids: entityIds }))

server.registerTool('save_book', {
  description: 'Change a hub as shown on the Hubs page (ids from get_world, under books): homeId (the city, town or ship it is; everything inside belongs to it and it goes by that place\'s name), name (only for a name other than the place\'s), mapId, color (#rrggbb), rules (how the place works: laws, customs, what gets you in trouble).',
  inputSchema: {
    bookId: z.number().int().positive(),
    name: z.string().optional(),
    homeId: z.number().int().positive().nullable().optional(),
    mapId: z.number().int().positive().nullable().optional(),
    color: z.string().optional(),
    rules: z.string().optional(),
  },
}, async ({ bookId, homeId, mapId, ...f }) => asText((await callApi(`/api/roster/books/${bookId}`, { method: 'PATCH', body: JSON.stringify(given({ ...f, home_id: homeId, map_id: mapId })) })).body))

server.registerTool('get_people_cards', {
  description: 'Read every person\'s card (by entity id: one short line per slot, e.g. look, talk, wants, knows), the slots themselves (key, label, color) and all "not yet" notes (things a person or place must not give away yet).',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => asText((await callApi(`/api/cards?campaignId=${campaignId}`)).body))

server.registerTool('save_person_card', {
  description: 'Write lines on an NPC\'s card, shown in every scene they\'re in and on their page. lines is keyed by slot key from get_people_cards, e.g. {"look": "…", "talk": "…"}; only the slots sent change, "" clears one. Keep each to a line or two. Put a few spoken sample lines in talk, one per line.',
  inputSchema: { entityId: z.number().int().positive(), lines: z.record(z.string()) },
}, async ({ entityId, lines }) => asText((await callApi(`/api/cards/${entityId}`, { method: 'PATCH', body: JSON.stringify({ lines }) })).body))

server.registerTool('save_not_yet', {
  description: 'Add a "not yet" note to a person, place or faction (entityId + text): something they must not give away yet. Change one with noteId + text; remove it once revealed with noteId + deleteNote: true.',
  inputSchema: {
    entityId: z.number().int().positive().optional(),
    noteId: z.number().int().positive().optional(),
    text: z.string().optional(),
    deleteNote: z.boolean().optional(),
  },
}, async ({ entityId, noteId, text, deleteNote }) => {
  const r = noteId
    ? await callApi(`/api/not-yet/${noteId}`, deleteNote ? { method: 'DELETE' } : { method: 'PATCH', body: JSON.stringify({ text }) })
    : await callApi('/api/not-yet', { method: 'POST', body: JSON.stringify({ entityId, text }) })
  return asText(r.body)
})

server.registerTool('list_rulings', {
  description: 'Read the table rulings: how the DM decided something once, so it goes the same way next time. Check here before answering a rules question.',
  inputSchema: { campaignId: z.number().int().positive() },
}, async ({ campaignId }) => asText((await callApi(`/api/rulings?campaignId=${campaignId}`)).body))

server.registerTool('save_ruling', {
  description: 'Add a table ruling (title, optional body and sessionNumber), change one (rulingId) or remove it (rulingId + deleteRuling: true).',
  inputSchema: {
    campaignId: z.number().int().positive(),
    rulingId: z.number().int().positive().optional(),
    title: z.string().optional(),
    body: z.string().optional(),
    sessionNumber: z.number().int().positive().optional(),
    deleteRuling: z.boolean().optional(),
  },
}, async ({ campaignId, rulingId, title, body, sessionNumber, deleteRuling }) => {
  const r = rulingId
    ? await callApi(`/api/rulings/${rulingId}`, deleteRuling ? { method: 'DELETE' } : { method: 'PATCH', body: JSON.stringify(given({ title, body })) })
    : await callApi('/api/rulings', { method: 'POST', body: JSON.stringify({ campaignId, ...given({ title, body, session_number: sessionNumber }) }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Naval combat: ships in an encounter
// ---------------------------------------------------------------------------

const SHIP_PRESET_KEYS = ['skuttle', 'skirmisher', 'sprinter', 'buccaneer', 'striker', 'hauler', 'tactician', 'trader', 'bull', 'prowler', 'admiral-class', 'bombardier', 'cloudbuster', 'rowboat', 'launch'] as const

server.registerTool('add_ships', {
  description: 'Put ships into an encounter for naval combat (the Ships panel of the combat tracker). preset fills size, AC, hull, masts, agility and speed from the ship table; any field you pass overrides it. side: ally = the party\'s ship, enemy = the other one.',
  inputSchema: {
    encounterId: z.number().int().positive(),
    ships: z.array(z.object({
      name: z.string().min(1),
      side: z.enum(['ally', 'enemy']).optional(),
      preset: z.enum(SHIP_PRESET_KEYS).optional(),
      size: z.number().int().min(0).max(4).optional(),
      ac: z.number().int().optional(),
      hullMax: z.number().int().positive().optional(),
      helmsman: z.string().optional(),
      helmBonus: z.number().int().optional().describe('helmsman INT or WIS mod + water-vehicle proficiency'),
      notes: z.string().optional(),
    })).min(1),
  },
}, async ({ encounterId, ships }) => {
  const results: unknown[] = []
  for (const { name, side, preset, hullMax, ...rest } of ships) {
    const data: Record<string, unknown> = { preset, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) }
    if (hullMax) Object.assign(data, { hullMax, hull: hullMax })
    const r = await callApi('/api/naval/ships', { method: 'POST', body: JSON.stringify({ encounterId, name, side, data }) })
    results.push(r.ok ? { id: (r.body as { id: number }).id, name } : { name, error: r.body })
  }
  return asText(results)
})

// ---------------------------------------------------------------------------
// Stat blocks (NPCs and players)
// ---------------------------------------------------------------------------

const featureSchema = z.object({ name: z.string(), text: z.string() })
const statBlockSchema = z.object({
  size: z.string().nullable().optional(),
  kind: z.string().nullable().optional().describe('"humanoid (human)", "dragon" …'),
  alignment: z.string().nullable().optional(),
  ac: z.number().int().nullable().optional(),
  ac_note: z.string().nullable().optional(),
  hp: z.number().int().nullable().optional(),
  hp_formula: z.string().nullable().optional(),
  speed: z.string().nullable().optional(),
  str: z.number().int().nullable().optional(),
  dex: z.number().int().nullable().optional(),
  con: z.number().int().nullable().optional(),
  int: z.number().int().nullable().optional(),
  wis: z.number().int().nullable().optional(),
  cha: z.number().int().nullable().optional(),
  saves: z.string().nullable().optional(),
  skills: z.string().nullable().optional(),
  vulnerabilities: z.string().nullable().optional(),
  resistances: z.string().nullable().optional(),
  immunities: z.string().nullable().optional(),
  condition_immunities: z.string().nullable().optional(),
  senses: z.string().nullable().optional(),
  languages: z.string().nullable().optional(),
  cr: z.string().nullable().optional(),
  xp: z.number().int().nullable().optional(),
  traits: z.array(featureSchema).optional(),
  actions: z.array(featureSchema).optional(),
  bonus_actions: z.array(featureSchema).optional(),
  reactions: z.array(featureSchema).optional(),
  legendary: z.array(featureSchema).optional(),
  notes: z.string().nullable().optional().describe('How it fights, tactics, rules for this fight'),
})

server.registerTool('get_stat_block', {
  description: 'Read the combat stat block of an NPC (the one the combat tracker shows). null = it has none yet.',
  inputSchema: { entityId: z.number().int().positive() },
}, async ({ entityId }) => asText((await callApi(`/api/monsters/npc/${entityId}`)).body))

server.registerTool('set_stat_block', {
  description: 'Write an NPC\'s combat stat block (shown on its page and in every encounter it joins). mode "merge" (default) changes only the fields you pass; "replace" swaps the whole block; block null removes it. Show the user what you will change and wait for OK.',
  inputSchema: {
    entityId: z.number().int().positive(),
    block: statBlockSchema.nullable(),
    mode: z.enum(['merge', 'replace']).optional(),
  },
}, async ({ entityId, block, mode }) => {
  let next: unknown = block
  if (block && mode !== 'replace') {
    const cur = await callApi(`/api/monsters/npc/${entityId}`)
    next = { ...(((cur.body as { block?: object } | null)?.block) ?? {}), ...block }
  }
  const r = await callApi(`/api/monsters/npc/${entityId}`, { method: 'PUT', body: JSON.stringify({ block: next }) })
  return asText(r.body)
})

// ---------------------------------------------------------------------------
// Encounters: edit what's already there
// ---------------------------------------------------------------------------

server.registerTool('get_encounter', {
  description: 'Read one encounter in full: status, round, participants (id, name, HP, initiative, notes, effects, stat block) and its ships.',
  inputSchema: { encounterId: z.number().int().positive() },
}, async ({ encounterId }) => {
  const [enc, naval] = await Promise.all([callApi(`/api/encounters/${encounterId}`), callApi(`/api/naval/encounter/${encounterId}`)])
  return asText({ ...(enc.body as object), naval: naval.ok ? naval.body : null })
})

server.registerTool('update_encounter', {
  description: 'Change an encounter: rename it, attach it to a session, write its notepad, add participants, edit participants (HP, max HP, initiative, notes — notes are shown to the DM in combat — status such as downed or dead, reserve bench, concentration), or remove participants. Participant ids come from get_encounter. Show the user what you will change and wait for OK.',
  inputSchema: {
    encounterId: z.number().int().positive(),
    name: z.string().min(1).optional(),
    sessionId: z.number().int().positive().nullable().optional(),
    add: z.array(z.object({ entityId: z.number().int().positive(), maxHp: z.number().int().positive().optional() })).optional(),
    edit: z.array(z.object({
      participantId: z.number().int().positive(),
      currentHp: z.number().int().nonnegative().optional(),
      maxHp: z.number().int().positive().optional(),
      tempHp: z.number().int().nonnegative().optional(),
      initiative: z.number().int().nullable().optional(),
      notes: z.string().optional(),
      combatStatus: z.enum(['active', 'downed', 'stable', 'dead', 'absent']).optional().describe('in the fight, at 0 HP rolling death saves, stable at 0, dead, or out of the fight'),
      inReserve: z.boolean().optional().describe('true = on the reserve bench (not in the turn order yet)'),
      concentration: z.string().nullable().optional().describe('spell they are concentrating on; null ends it'),
      side: z.enum(['ally', 'enemy', 'neutral']).nullable().optional().describe('which side they fight on; null = default (players ally, library monsters enemy)'),
    })).optional(),
    remove: z.array(z.number().int().positive()).optional().describe('participant ids'),
    notepad: z.string().optional().describe('the fight\'s sticky notepad (markdown); replaces it'),
  },
}, async ({ encounterId, name, sessionId, add, edit, remove, notepad }) => {
  const out: Record<string, unknown> = {}
  const edited: unknown[] = []
  const removed: unknown[] = []
  if (name !== undefined || sessionId !== undefined || notepad !== undefined) {
    const patch: Record<string, unknown> = {}
    if (name !== undefined) patch.name = name
    if (sessionId !== undefined) patch.session_id = sessionId
    if (notepad !== undefined) patch.notepad = notepad
    out.encounter = (await callApi(`/api/encounters/${encounterId}`, { method: 'PATCH', body: JSON.stringify(patch) })).body
  }
  if (add?.length) {
    out.added = (await callApi(`/api/encounters/${encounterId}/participants`, { method: 'POST', body: JSON.stringify({ participants: add.map(a => ({ entityId: a.entityId, maxHp: a.maxHp, currentHp: a.maxHp })) }) })).ok
  }
  for (const e of edit ?? []) {
    const r = await callApi(`/api/encounters/${encounterId}/participants/${e.participantId}`, {
      method: 'PATCH',
      body: JSON.stringify(Object.fromEntries(Object.entries({
        current_hp: e.currentHp, max_hp: e.maxHp, temp_hp: e.tempHp, initiative: e.initiative, notes: e.notes,
        combat_status: e.combatStatus, in_reserve: e.inReserve, concentration: e.concentration, side: e.side,
      }).filter(([, v]) => v !== undefined))),
    })
    edited.push({ participantId: e.participantId, ok: r.ok })
  }
  for (const id of remove ?? []) {
    const r = await callApi(`/api/encounters/${encounterId}/participants/${id}`, { method: 'DELETE' })
    removed.push({ participantId: id, ok: r.ok })
  }
  if (edited.length) out.edited = edited
  if (removed.length) out.removed = removed
  return asText(out)
})

server.registerTool('update_ships', {
  description: 'Change or remove ships in an encounter. data fields (merged into the ship): size, agility, ac, speed, hull, hullMax, masts (HP per mast), wheel, rudder, helmsman, helmBonus, deckhands, weapons, fires, repairs, notes. Ship ids from get_encounter.',
  inputSchema: {
    edit: z.array(z.object({
      shipId: z.number().int().positive(),
      name: z.string().optional(),
      side: z.enum(['ally', 'enemy']).optional(),
      data: z.record(z.string(), z.any()).optional(),
    })).optional(),
    remove: z.array(z.number().int().positive()).optional(),
    encounterId: z.number().int().positive().describe('the encounter the ships belong to'),
  },
}, async ({ edit, remove, encounterId }) => {
  const cur = await callApi(`/api/naval/encounter/${encounterId}`)
  const ships = ((cur.body as { ships?: Array<{ id: number, data: object }> } | null)?.ships) ?? []
  const results: unknown[] = []
  for (const e of edit ?? []) {
    const ship = ships.find(s => s.id === e.shipId)
    if (!ship) {
      results.push({ shipId: e.shipId, ok: false, error: 'not in this encounter' })
      continue
    }
    const r = await callApi(`/api/naval/ships/${e.shipId}`, { method: 'PATCH', body: JSON.stringify({ name: e.name, side: e.side, data: e.data ? { ...ship.data, ...e.data } : undefined }) })
    results.push({ shipId: e.shipId, ok: r.ok })
  }
  for (const id of remove ?? []) {
    const r = await callApi(`/api/naval/ships/${id}`, { method: 'DELETE' })
    results.push({ shipId: id, removed: r.ok })
  }
  return asText(results)
})

// ---------------------------------------------------------------------------
// Everything else: the whole DM Hero API
// ---------------------------------------------------------------------------

interface ApiRoute { method: string, path: string, body?: string, query?: string }

server.registerTool('list_api_routes', {
  description: 'List DM Hero\'s API endpoints (method, path, body/query hints) so you can reach ANY part of the app with api_request — sessions, calendar, maps, groups, documents, relations, tags, folders, quests, story board, roll tables, music, shops, reputation, players, settings, and so on. filter = words that must appear in the path (e.g. "calendar events", "maps markers"). Prefer the dedicated tools when one fits.',
  inputSchema: { filter: z.string().optional() },
}, async ({ filter }) => {
  const words = (filter ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  const list = (apiRoutes as ApiRoute[]).filter(r => words.every(w => r.path.toLowerCase().includes(w)))
  return asText({ count: list.length, routes: list.slice(0, 200).map(r => `${r.method} ${r.path}${r.query ? `  ?${r.query}` : ''}${r.body ? `  body ${r.body}` : ''}`) })
})

server.registerTool('api_request', {
  description: 'Call any DM Hero API endpoint directly (find it with list_api_routes). Use for anything no dedicated tool covers: editing or deleting sessions, calendar events, map markers, documents, relations, tags, folders, groups, roll tables, shop stock, settings, etc. GET first to see the current shape, send only the fields you change. Before any change, show the user what will change and wait for OK; DELETE only when the user asked for it.',
  inputSchema: {
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
    path: z.string().regex(/^\/api\//, 'must start with /api/').describe('e.g. /api/calendar/events/12 — fill in :params'),
    query: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    body: z.any().optional(),
  },
}, async ({ method, path, query, body }) => {
  if (path.includes('..')) return asText({ ok: false, error: 'Invalid path' })
  const qs = query ? `?${new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString()}` : ''
  const r = await callApi(`${path}${qs}`, { method, body: body === undefined || method === 'GET' ? undefined : JSON.stringify(body) })
  return asText({ ok: r.ok, status: r.status, body: r.body })
})

const transport = new StdioServerTransport()
await server.connect(transport)
