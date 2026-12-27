import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest'
import type Database from 'better-sqlite3'
import { getTestDb } from '../utils/test-db'
import {
  clampClock, clusterColor, isArmed, nearbyLocationIds, nextStoryColor, countObjectives, readQuestMetadata, stageOf, storyPictures,
  type FactionAgenda, type StoryClock, type Quest, type Questline, type StoryBeat, type PlaceKit, type StoryBoard, type StoryCluster, type StoryLine, type StoryMap, type StoryMapEdge, type StoryMapNode,
} from '../../types/story'
import { matchSubRoute } from '../../server/utils/subRouter'

// Story Board: storylines → clusters → beats, sparks shelf, tray, quests, agendas
let db: Database.Database

vi.mock('../../server/utils/db', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../server/utils/db')>()
  return { ...original, getDb: () => db }
})

interface FakeEvent { method: string, context: { params: Record<string, string> }, body?: unknown, query?: Record<string, unknown> }

beforeAll(() => {
  const g = globalThis as Record<string, unknown>
  g.defineEventHandler = (handler: unknown) => handler
  g.readBody = async (e: FakeEvent) => e.body
  g.getQuery = (e: FakeEvent) => e.query ?? {}
  g.getRouterParam = (e: FakeEvent, name: string) => e.context.params[name]
  g.createError = (o: { statusCode: number, message: string }) => Object.assign(new Error(o.message), { statusCode: o.statusCode })
})

let campaignId: number
const typeId = (name: string) => (db.prepare('SELECT id FROM entity_types WHERE name = ?').get(name) as { id: number }).id
function entity(type: string, name: string, parent: number | null = null): number {
  return Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, parent_entity_id) VALUES (?, ?, ?, ?)').run(typeId(type), campaignId, name, parent).lastInsertRowid)
}

beforeEach(() => {
  db = getTestDb()
  campaignId = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Aevum').lastInsertRowid)
})

async function story<T>(method: string, path: string, body?: unknown, query?: Record<string, unknown>): Promise<T> {
  const handler = (await import('../../server/api/story/[...path]')).default as unknown as (e: FakeEvent) => Promise<T>
  return await handler({ method, context: { params: { path } }, body, query })
}
async function quests<T>(method: string, path: string, body?: unknown, query?: Record<string, unknown>): Promise<T> {
  const handler = (await import('../../server/api/quests/[...path]')).default as unknown as (e: FakeEvent) => Promise<T>
  return await handler({ method, context: { params: { path } }, body, query })
}
const board = () => story<StoryBoard>('GET', 'board', undefined, { campaignId })

describe('story board helpers', () => {
  it('colors a cluster by the chosen parameter, always with theme color names', () => {
    const lines = [{ id: 1, color: 3 }]
    const c = { storyline_id: 1, heat: 'hot' as const, status: 'dormant' as const, location_id: 42 }
    expect(clusterColor(c, 'storyline', lines)).toBe('story-3')
    expect(clusterColor({ ...c, storyline_id: null }, 'storyline', lines)).toBe('surface-variant')
    expect(clusterColor(c, 'heat', lines)).toBe('error')
    expect(clusterColor(c, 'status', lines)).toBe('warning')
    expect(clusterColor(c, 'region', lines, [7, 42])).toBe('story-2')
  })

  it('finds the places near the party: where they are, what is inside it, what it is inside', () => {
    const locations = [
      { id: 1, parent_id: null }, // continent
      { id: 2, parent_id: 1 }, // region
      { id: 3, parent_id: 2 }, // city (party here)
      { id: 4, parent_id: 3 }, // tavern
      { id: 5, parent_id: 1 }, // other region
    ]
    expect([...nearbyLocationIds(3, locations)].sort()).toEqual([1, 2, 3, 4])
    expect(nearbyLocationIds(null, locations).size).toBe(0)
  })

  it('clamps clocks, picks unused storyline colors, reads quest metadata safely', () => {
    expect(clampClock(9, 6)).toEqual({ size: 6, filled: 6 })
    expect(clampClock(-1, 5)).toEqual({ size: 6, filled: 0 })
    expect(nextStoryColor([1, 2, 4])).toBe(3)
    expect(nextStoryColor([1, 2, 3, 4, 5, 6])).toBe(7)
    expect(nextStoryColor([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe(1)
    expect(readQuestMetadata('{"status":"bogus","objectives":["Find the key",{"text":"","done":true}]}')).toMatchObject({
      status: 'rumor',
      objectives: [{ text: 'Find the key', done: false }],
    })
    expect(readQuestMetadata('not json').status).toBe('rumor')
  })

  it('sub-router matches patterns and params', () => {
    const h = (() => null) as never
    const routes = { 'beats': { POST: h }, 'beats/:id': { PATCH: h } }
    expect(matchSubRoute(routes, 'PATCH', 'beats/12')?.params).toEqual({ id: '12' })
    expect(matchSubRoute(routes, 'GET', 'nope')).toBeNull()
    expect(() => matchSubRoute(routes, 'GET', 'beats')).toThrow()
  })
})

describe('story board API', () => {
  it('builds a board: storyline → cluster → beats with links, sparks and the tray', async () => {
    const line = await story<StoryLine>('POST', 'storylines', { campaignId, name: 'The Drowned Crown' })
    expect(line.color).toBe(1)
    const second = await story<StoryLine>('POST', 'storylines', { campaignId, name: 'Court Intrigue' })
    expect(second.color).toBe(2)

    const harbor = entity('Location', 'Harbor')
    const npc = entity('NPC', 'Captain Vey')
    const cluster = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'Smugglers', storyline_id: line.id, heat: 'hot', location_id: harbor })
    expect(cluster).toMatchObject({ title: 'Smugglers', heat: 'hot', location_name: 'Harbor', collapsed: false })

    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Ambush at the docks', cluster_id: cluster.id, kind: 'combat', entity_ids: [npc, 999999], in_tray: true })
    expect(beat.entities).toEqual([{ id: npc, name: 'Captain Vey', type: 'NPC' }])
    expect(beat.tray_order).toBe(0)
    const spark = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'A gull with a message' })
    expect(spark.cluster_id).toBeNull()

    // Drag the spark into the cluster, above the ambush
    await story('POST', 'order', { campaignId, lists: [{ clusterId: cluster.id, beatIds: [spark.id, beat.id] }] })
    let b = await board()
    expect(b.beats.filter(x => x.cluster_id === cluster.id).map(x => x.title)).toEqual(['A gull with a message', 'Ambush at the docks'])

    // Played in a session → leaves the tray
    const session = Number(db.prepare('INSERT INTO sessions (campaign_id, title) VALUES (?, ?)').run(campaignId, 'Session 3').lastInsertRowid)
    const played = await story<StoryBeat>('PATCH', `beats/${beat.id}`, { played_session_id: session })
    expect(played).toMatchObject({ status: 'played', tray_order: null, played_session_id: session })

    // Saving the edit dialog as-is (same session) keeps it played; setting it back to ready un-plays it
    const resaved = await story<StoryBeat>('PATCH', `beats/${beat.id}`, { title: 'Ambush at the docks', played_session_id: session })
    expect(resaved).toMatchObject({ status: 'played', played_session_id: session })
    const restored = await story<StoryBeat>('PATCH', `beats/${beat.id}`, { status: 'ready', played_session_id: session, in_tray: true })
    expect(restored.status).toBe('ready')
    expect(restored.played_session_id).toBeNull()
    expect(restored.tray_order).not.toBeNull()
    await story('PATCH', `beats/${beat.id}`, { played_session_id: session })

    // Settings
    await story('PATCH', 'settings', { campaignId, color_by: 'region', party_location_id: harbor })
    b = await board()
    expect(b.settings).toEqual({ color_by: 'region', party_location_id: harbor, group_by: 'storyline', compact: false, acts: null, rep_consequences: true, rep_rumors: true, palette: { custom: [], hidden: [] }, cast: { add: [], off: [] } })
    await story('PATCH', 'settings', { campaignId, cast: { add: [{ id: 7, scenes: [1, 'x'] }, { id: 'no' }], off: null } })
    await story('PATCH', 'settings', { campaignId, compact: false })
    expect((await board()).settings.cast).toEqual({ add: [{ id: 7, scenes: [1] }], off: [] })
    await story('PATCH', 'settings', { campaignId, acts: [' Prologue ', '', 'The Spire'] })
    expect((await board()).settings.acts).toEqual(['Prologue', 'The Spire'])
    await story('PATCH', 'settings', { campaignId, acts: [] })
    expect((await board()).settings.acts).toBeNull()
    await story('PATCH', 'settings', { campaignId, group_by: 'heat', compact: true })
    expect((await board()).settings).toMatchObject({ group_by: 'heat', compact: true, color_by: 'region' })

    // Deleting the cluster sends its beats back to the sparks shelf
    await story('DELETE', `clusters/${cluster.id}`, undefined, {})
    b = await board()
    expect(b.clusters).toHaveLength(0)
    expect(b.beats.every(x => x.cluster_id === null)).toBe(true)

    // Deleting a storyline keeps nothing broken
    await story('DELETE', `storylines/${line.id}`)
    expect((await board()).storylines.map(s => s.name)).toEqual(['Court Intrigue'])
  })

  it('new beats in a cluster start with the cluster\'s entries and its quest\'s involved ones', async () => {
    const npc = entity('NPC', 'Harbormaster')
    const ship = entity('Location', 'The Seawind')
    const rival = entity('NPC', 'Smuggler Queen')
    const quest = await quests<Quest>('POST', '', { campaignId, name: 'Missing ship', involved_ids: [rival] })
    const cluster = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'Smugglers', entity_ids: [npc, ship], quest_id: quest.id })
    expect(cluster.entities.map(e => e.name)).toEqual(['Harbormaster', 'The Seawind'])
    const quick = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Quick add', cluster_id: cluster.id })
    expect(quick.entities.map(e => e.name).sort()).toEqual(['Harbormaster', 'Smuggler Queen', 'The Seawind'])
    const explicit = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Picked by hand', cluster_id: cluster.id, entity_ids: [npc] })
    expect(explicit.entities.map(e => e.name)).toEqual(['Harbormaster'])
    const spark = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Loose' })
    expect(spark.entities).toEqual([])
  })

  it('rejects other campaigns\' entries and unknown campaigns', async () => {
    const other = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Other').lastInsertRowid)
    const foreign = Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name) VALUES (?, ?, ?)').run(typeId('NPC'), other, 'Stranger').lastInsertRowid)
    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Hello', entity_ids: [foreign] })
    expect(beat.entities).toEqual([])
    await expect(story('GET', 'board', undefined, { campaignId: 999999 })).rejects.toMatchObject({ statusCode: 400 })
    await expect(story('PATCH', 'beats/999999', {})).rejects.toMatchObject({ statusCode: 404 })
  })

  it('faction agendas keep their clock in range', async () => {
    const faction = entity('Faction', 'The Tide Court')
    const agenda = await story<FactionAgenda>('POST', 'agendas', { campaignId, faction_id: faction, goal: 'Seize the harbor', clock_size: 4 })
    expect(agenda).toMatchObject({ faction_name: 'The Tide Court', clock_size: 4, clock_filled: 0, status: 'active' })
    const filled = await story<FactionAgenda>('PATCH', `agendas/${agenda.id}`, { clock_filled: 10 })
    expect(filled.clock_filled).toBe(4)
    expect(await story<FactionAgenda[]>('GET', 'agendas', undefined, { campaignId, factionId: faction })).toHaveLength(1)
    await expect(story('POST', 'agendas', { campaignId, faction_id: entity('NPC', 'Not a faction'), goal: 'x' })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('standalone clocks need no faction: tick, link a beat, clear and restore', async () => {
    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Sinking hull', in_tray: true })
    const air = await story<StoryClock>('POST', 'clocks', { campaignId, label: 'Air', clock_size: 6, beat_id: beat.id })
    expect(air).toMatchObject({ label: 'Air', clock_size: 6, clock_filled: 0, beat_id: beat.id, beat_title: 'Sinking hull', cleared: false })
    expect((await story<StoryClock>('PATCH', `clocks/${air.id}`, { tick: 2 })).clock_filled).toBe(2)
    expect((await story<StoryClock>('PATCH', `clocks/${air.id}`, { tick: 9 })).clock_filled).toBe(6)
    expect((await story<StoryClock>('PATCH', `clocks/${air.id}`, { tick: -1 })).clock_filled).toBe(5)
    const watch = await story<StoryClock>('POST', 'clocks', { campaignId, label: 'Guards notice', clock_size: 4 })
    expect(watch.beat_id).toBeNull()
    // A beat from another campaign is not linked
    const other = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Other').lastInsertRowid)
    const foreign = await story<StoryBeat>('POST', 'beats', { campaignId: other, title: 'Elsewhere' })
    expect((await story<StoryClock>('PATCH', `clocks/${watch.id}`, { beat_id: foreign.id })).beat_id).toBeNull()
    // Clear one: live ones first; clear all; restore
    expect((await story<StoryClock>('PATCH', `clocks/${air.id}`, { cleared: true })).cleared).toBe(true)
    expect((await story<StoryClock[]>('GET', 'clocks', undefined, { campaignId })).map(c => c.label)).toEqual(['Guards notice', 'Air'])
    const all = await story<StoryClock[]>('POST', 'clocks/clear', { campaignId })
    expect(all.every(c => c.cleared)).toBe(true)
    expect((await story<StoryClock>('PATCH', `clocks/${air.id}`, { cleared: false })).cleared).toBe(false)
    // Deleting the beat keeps the clock, unlinked
    await story('DELETE', `beats/${beat.id}`)
    expect((await story<StoryClock[]>('GET', 'clocks', undefined, { campaignId })).find(c => c.id === air.id)).toMatchObject({ beat_id: null, beat_title: null })
    await story('DELETE', `clocks/${watch.id}`)
    expect(await story<StoryClock[]>('GET', 'clocks', undefined, { campaignId })).toHaveLength(1)
    await expect(story('POST', 'clocks', { campaignId, label: ' ' })).rejects.toMatchObject({ statusCode: 400 })
  })
})

describe('archive', () => {
  it('skips a scene without moving, playing or removing it', async () => {
    const [a, b] = [await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Docks', in_tray: true }), await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Bakery', in_tray: true })]
    expect(await story<StoryBeat>('PATCH', `beats/${a.id}`, { skipped: true })).toMatchObject({ skipped: true, status: a.status, tray_order: a.tray_order })
    expect(await story<StoryBeat>('PATCH', `beats/${b.id}`, { title: 'Bakery!' })).toMatchObject({ skipped: false, tray_order: b.tray_order })
    expect(await story<StoryBeat>('PATCH', `beats/${a.id}`, { skipped: false })).toMatchObject({ skipped: false, tray_order: a.tray_order })
    // Off the list and back on it: no longer skipped
    await story('PATCH', `beats/${a.id}`, { skipped: true })
    await story('PATCH', `beats/${a.id}`, { in_tray: false })
    expect(await story<StoryBeat>('PATCH', `beats/${a.id}`, { in_tray: true })).toMatchObject({ skipped: false })
  })

  it('archives clusters and beats (out of the tray) and restores them', async () => {
    const cluster = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'Old thread' })
    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Planned', cluster_id: cluster.id, in_tray: true })
    const spark = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Loose idea', in_tray: true })
    expect((await story<StoryCluster>('PATCH', `clusters/${cluster.id}`, { archived: true })).archived).toBe(true)
    expect((await story<StoryBeat>('PATCH', `beats/${spark.id}`, { archived: true })).archived).toBe(true)
    const b = await board()
    expect(b.beats.find(x => x.id === beat.id)!.tray_order).toBeNull()
    expect(b.beats.find(x => x.id === spark.id)).toMatchObject({ archived: true, tray_order: null })
    expect((await story<StoryCluster>('PATCH', `clusters/${cluster.id}`, { archived: false })).archived).toBe(false)
    expect((await story<StoryBeat>('PATCH', `beats/${spark.id}`, { archived: false })).archived).toBe(false)
  })
})

describe('story map', () => {
  it('places quests, clusters and beats, joins them with arrows, cleans up what is gone', async () => {
    const quest = await quests<Quest>('POST', '', { campaignId, name: 'Get our weapons back' })
    const cluster = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'The guardhouse' })
    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'Bribe the guard', cluster_id: cluster.id })

    const q = await story<StoryMapNode>('POST', 'map/nodes', { campaignId, kind: 'quest', ref_id: quest.id, x: 0, y: 0 })
    const c = await story<StoryMapNode>('POST', 'map/nodes', { campaignId, kind: 'cluster', ref_id: cluster.id, x: 300, y: 0, act: 2 })
    expect(c.act).toBe(2)
    expect((await story<StoryMapNode>('PATCH', `map/nodes/${c.id}`, { act: null })).act).toBeNull()
    expect((await story<StoryMapNode>('PATCH', `map/nodes/${c.id}`, { act: 1 })).x).toBe(300)
    const b = await story<StoryMapNode>('POST', 'map/nodes', { campaignId, kind: 'beat', ref_id: beat.id, x: 600, y: 0 })
    // Adding the same thing again moves the card instead of duplicating it
    expect((await story<StoryMapNode>('POST', 'map/nodes', { campaignId, kind: 'beat', ref_id: beat.id, x: 650, y: 40 })).id).toBe(b.id)
    await expect(story('POST', 'map/nodes', { campaignId, kind: 'beat', ref_id: 99999 })).rejects.toMatchObject({ statusCode: 400 })

    const e1 = await story<StoryMapEdge>('POST', 'map/edges', { campaignId, from_node: q.id, to_node: c.id, label: ' if they go quietly ' })
    expect(e1.label).toBe('if they go quietly')
    const e2 = await story<StoryMapEdge>('POST', 'map/edges', { campaignId, from_node: c.id, to_node: b.id })
    expect(e2.kind).toBe('leads')
    expect((await story<StoryMapEdge>('PATCH', `map/edges/${e2.id}`, { kind: 'related' })).kind).toBe('related')
    await expect(story('POST', 'map/edges', { campaignId, from_node: c.id, to_node: c.id })).rejects.toMatchObject({ statusCode: 400 })
    expect((await story<StoryMapEdge>('PATCH', `map/edges/${e1.id}`, { label: '' })).label).toBeNull()

    await story('POST', 'map/positions', { campaignId, nodes: [{ id: q.id, x: 10, y: 20 }] })
    let map = await story<StoryMap>('GET', 'map', undefined, { campaignId })
    expect(map.nodes).toHaveLength(3)
    expect(map.nodes.find(n => n.id === q.id)).toMatchObject({ x: 10, y: 20 })
    expect(map.edges).toHaveLength(2)

    // Deleting the beat removes its card and its arrows; taking a card off the map keeps the quest
    await story('DELETE', `beats/${beat.id}`)
    await story('DELETE', `map/nodes/${q.id}`)
    map = await story<StoryMap>('GET', 'map', undefined, { campaignId })
    expect(map.nodes.map(n => n.kind)).toEqual(['cluster'])
    expect(map.edges).toEqual([])
    expect(await quests<Quest>('GET', String(quest.id))).toMatchObject({ name: 'Get our weapons back' })
  })
})

describe('quests API', () => {
  it('creates, edits, lists and soft-deletes quests', async () => {
    const giver = entity('NPC', 'Harbormaster')
    const q = await quests<Quest>('POST', '', { campaignId, name: 'Find the missing ship', giver_id: giver, objectives: ['Ask at the docks', 'Search the reef'] })
    expect(q).toMatchObject({ status: 'rumor', giver_name: 'Harbormaster', giver_type: 'NPC', objectives: [{ text: 'Ask at the docks', done: false }, { text: 'Search the reef', done: false }] })

    const moved = await quests<Quest>('PATCH', String(q.id), { status: 'active', objectives: [{ text: 'Ask at the docks', done: true }] })
    expect(moved.status).toBe('active')
    expect(moved.giver_name).toBe('Harbormaster') // untouched fields stay
    expect(moved.objectives).toEqual([{ text: 'Ask at the docks', done: true }])
    // Missed is neither done nor open, keeps its reason, and doesn't hold the quest back
    const missed = await quests<Quest>('PATCH', String(q.id), { status: 'completed', objectives: [{ text: 'Ask at the docks', done: true }, { text: 'Search the reef', done: true, missed: true, why: ' The tide took it ' }] })
    expect(missed).toMatchObject({ status: 'completed', objectives: [{ text: 'Ask at the docks', done: true }, { text: 'Search the reef', done: false, missed: true, why: 'The tide took it' }] })
    expect(countObjectives(missed.objectives)).toEqual({ done: 1, missed: 1, left: 0, total: 2 })
    const back = await quests<Quest>('PATCH', String(q.id), { status: 'active', objectives: [{ text: 'Ask at the docks', done: true }, { text: 'Search the reef', missed: false, why: 'The tide took it' }] })
    expect(back.objectives[1]).toEqual({ text: 'Search the reef', done: false })

    // Entries involved in the quest are relations, so they show up as connections both ways
    const ship = entity('Location', 'The Seawind')
    const linked = await quests<Quest>('PATCH', String(q.id), { involved_ids: [ship, giver, q.id] })
    expect(linked.involved.map(e => e.name)).toEqual(['Harbormaster', 'The Seawind'])
    expect(db.prepare('SELECT COUNT(*) AS n FROM entity_relations WHERE from_entity_id = ? AND relation_type = ?').get(q.id, 'involved')).toEqual({ n: 2 })
    expect((await quests<Quest>('PATCH', String(q.id), { reward: '50 gp' })).involved).toHaveLength(2) // untouched unless sent

    expect((await quests<Quest[]>('GET', '', undefined, { campaignId })).map(x => x.name)).toEqual(['Find the missing ship'])
    await quests('DELETE', String(q.id))
    expect(await quests<Quest[]>('GET', '', undefined, { campaignId })).toEqual([])
    await expect(quests('GET', String(q.id))).rejects.toMatchObject({ statusCode: 404 })
  })

  it('questlines: several givers, hidden giver, major/minor, optional, chain order', async () => {
    const a = entity('NPC', 'Marisol')
    const b = entity('Faction', 'Tide Court')
    const line = await story<StoryLine>('POST', 'storylines', { campaignId, name: 'Crown' })
    const chain = await story<Questline>('POST', 'questlines', { campaignId, name: 'The sigil', storyline_id: line.id, importance: 'minor', optional: true })
    expect(chain).toMatchObject({ name: 'The sigil', storyline_id: line.id, importance: 'minor', optional: true })

    const q1 = await quests<Quest>('POST', '', { campaignId, name: 'Rumor of a sigil', giver_ids: [a, b], giver_hidden: true, questline_id: chain.id, importance: 'major' })
    expect(q1).toMatchObject({ giver_id: a, giver_name: 'Marisol', giver_ids: [a, b], giver_hidden: true, importance: 'major', optional: null, questline_id: chain.id })
    expect(q1.givers.map(g => g.name)).toEqual(['Marisol', 'Tide Court'])
    // Older callers sending one giver_id put it first and keep the rest
    expect((await quests<Quest>('PATCH', String(q1.id), { giver_id: b })).giver_ids).toEqual([b, a])
    expect((await quests<Quest>('PATCH', String(q1.id), { importance: null, optional: false })).importance).toBeNull()

    const q2 = await quests<Quest>('POST', '', { campaignId, name: 'Find the forger' })
    await story('POST', 'order', { campaignId, chains: [{ questlineId: chain.id, questIds: [q2.id, q1.id] }] })
    const all = await quests<Quest[]>('GET', '', undefined, { campaignId })
    expect(all.filter(q => q.questline_id === chain.id).sort((x, y) => x.questline_order - y.questline_order).map(q => q.name)).toEqual(['Find the forger', 'Rumor of a sigil'])
    expect((await story<StoryBoard>('GET', 'board', undefined, { campaignId })).questlines).toHaveLength(1)

    // Deleting the questline keeps its quests
    await story('DELETE', `questlines/${chain.id}`)
    expect((await quests<Quest>('GET', String(q2.id))).questline_id).toBeNull()
  })
})

describe('story board export / import', () => {
  it('round-trips storylines, clusters, beats, links, agendas and quest references', async () => {
    const { exportStoryBoard, importStoryBoard } = await import('../../server/utils/storyBoardTransfer')
    const npc = entity('NPC', 'Captain Vey')
    const faction = entity('Faction', 'The Tide Court')
    const line = await story<StoryLine>('POST', 'storylines', { campaignId, name: 'Crown', color: 4 })
    const cluster = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'Smugglers', storyline_id: line.id })
    await story('POST', 'beats', { campaignId, title: 'Ambush', cluster_id: cluster.id, entity_ids: [npc], in_tray: true })
    await story('POST', 'beats', { campaignId, title: 'Loose idea' })
    await story('POST', 'agendas', { campaignId, faction_id: faction, goal: 'Seize the harbor', clock_filled: 2 })
    const chain = await story<Questline>('POST', 'questlines', { campaignId, name: 'Main chain', storyline_id: line.id, optional: true })
    const quest = await quests<Quest>('POST', '', { campaignId, name: 'Missing ship', giver_id: npc, storyline_id: line.id, questline_id: chain.id })

    const qNode = await story<StoryMapNode>('POST', 'map/nodes', { campaignId, kind: 'quest', ref_id: quest.id, x: 5, y: 6 })
    const cNode = await story<StoryMapNode>('POST', 'map/nodes', { campaignId, kind: 'cluster', ref_id: cluster.id, x: 300, y: 6 })
    await story('POST', 'map/edges', { campaignId, from_node: cNode.id, to_node: qNode.id, label: 'if they win' })
    const refs = new Map([[npc, 'entity:1'], [faction, 'entity:2'], [quest.id, 'entity:3']])
    const data = exportStoryBoard(db, campaignId, refs, new Map())!
    expect(data.beats.map(b => b.title).sort()).toEqual(['Ambush', 'Loose idea'])

    // Into a fresh campaign with new entity ids
    const target = Number(db.prepare('INSERT INTO campaigns (name) VALUES (?)').run('Copy').lastInsertRowid)
    const add = (type: string, name: string, metadata: string | null = null) => Number(db.prepare('INSERT INTO entities (type_id, campaign_id, name, metadata) VALUES (?, ?, ?, ?)').run(typeId(type), target, name, metadata).lastInsertRowid)
    const npc2 = add('NPC', 'Captain Vey')
    const faction2 = add('Faction', 'The Tide Court')
    const quest2 = add('Quest', 'Missing ship', JSON.stringify({ status: 'rumor', giver_id: npc, storyline_id: line.id }))
    importStoryBoard(db, target, data, new Map([['entity:1', npc2], ['entity:2', faction2], ['entity:3', quest2]]), new Map())

    const copy = await story<StoryBoard>('GET', 'board', undefined, { campaignId: target })
    expect(copy.storylines).toMatchObject([{ name: 'Crown', color: 4 }])
    expect(copy.clusters[0]!.storyline_id).toBe(copy.storylines[0]!.id)
    const ambush = copy.beats.find(b => b.title === 'Ambush')!
    expect(ambush.cluster_id).toBe(copy.clusters[0]!.id)
    expect(ambush.entities.map(e => e.id)).toEqual([npc2])
    expect(ambush.tray_order).toBe(0)
    expect(copy.beats.find(b => b.title === 'Loose idea')!.cluster_id).toBeNull()
    expect(await story<FactionAgenda[]>('GET', 'agendas', undefined, { campaignId: target })).toMatchObject([{ faction_id: faction2, clock_filled: 2 }])
    const copyMap = await story<StoryMap>('GET', 'map', undefined, { campaignId: target })
    expect(copyMap.nodes.map(n => [n.kind, n.ref_id])).toEqual([['quest', quest2], ['cluster', copy.clusters[0]!.id]])
    expect(copyMap.edges).toMatchObject([{ label: 'if they win' }])
    expect(copy.questlines).toMatchObject([{ name: 'Main chain', optional: true, storyline_id: copy.storylines[0]!.id }])
    expect(await quests<Quest>('GET', String(quest2))).toMatchObject({ giver_id: npc2, giver_ids: [npc2], storyline_id: copy.storylines[0]!.id, questline_id: copy.questlines[0]!.id })
  })

  it('puts a whole cluster in the next session and keeps own storyline colors and presets', async () => {
    const line = await story<{ id: number }>('POST', 'storylines', { campaignId, name: 'Main', color: 2 })
    const cluster = await story<{ id: number }>('POST', 'clusters', { campaignId, title: 'Festival night', storyline_id: line.id })
    const a = await story<{ id: number }>('POST', 'beats', { campaignId, cluster_id: cluster.id, title: 'Sneak in' })
    const b = await story<{ id: number }>('POST', 'beats', { campaignId, cluster_id: cluster.id, title: 'Meet Wren', status: 'played' })
    await story('PATCH', `clusters/${cluster.id}`, { in_tray: true })
    let beats = (await board()).beats
    expect(beats.find(x => x.id === a.id)!.tray_order).not.toBeNull()
    expect(beats.find(x => x.id === b.id)!.tray_order).toBeNull()
    await story('PATCH', `clusters/${cluster.id}`, { in_tray: false })
    beats = (await board()).beats
    expect(beats.find(x => x.id === a.id)!.tray_order).toBeNull()

    expect(await story('PATCH', `storylines/${line.id}`, { custom_color: '#A03CD8' })).toMatchObject({ custom_color: '#a03cd8' })
    expect(clusterColor({ storyline_id: line.id, heat: 'warm', status: 'active', location_id: null }, 'storyline', [{ id: line.id, color: 2, custom_color: '#a03cd8' }])).toBe('#a03cd8')
    expect(await story('PATCH', `storylines/${line.id}`, { color: 5 })).toMatchObject({ color: 5, custom_color: null })
    const settings = await story<{ palette: unknown }>('PATCH', 'settings', { campaignId, palette: { custom: ['#112233', 'nope', '#112233'], hidden: [3, 99] } })
    expect(settings.palette).toEqual({ custom: ['#112233'], hidden: [3] })
  })
})

describe('place kits', () => {
  it('builds kits from relations, keeps a note per place, and counts open beats', async () => {
    const city = entity('Location', 'Vaelrun City')
    const tavern = entity('Location', 'The Last Round', city)
    const empty = entity('Location', 'Quiet Lane', city)
    const lucan = entity('NPC', 'Lucan')
    const faelan = entity('NPC', 'Faelan')
    const rel = db.prepare('INSERT INTO entity_relations (from_entity_id, to_entity_id, relation_type) VALUES (?, ?, ?)')
    rel.run(lucan, tavern, 'owns')
    rel.run(tavern, faelan, 'worksAt') // stored the other way round
    rel.run(lucan, city, 'livesIn') // only residents → not a kit on its own
    await story('POST', 'beats', { campaignId, title: 'Spiked drink', location_id: tavern })

    let kits = await story<PlaceKit[]>('GET', 'places', undefined, { campaignId })
    expect(kits.map(k => k.name)).toEqual(['The Last Round'])
    expect(kits[0]!.parent_name).toBe('Vaelrun City')
    expect(kits[0]!.people.map(p => [p.name, p.role])).toEqual([['Lucan', 'owns'], ['Faelan', 'worksAt']])
    expect(kits[0]!.live_beats).toBe(1)

    await story('PUT', `places/${empty}`, { campaignId, note: 'Mag feeds the pigeons here' })
    kits = await story<PlaceKit[]>('GET', 'places', undefined, { campaignId })
    expect(kits.find(k => k.id === empty)?.note).toBe('Mag feeds the pigeons here')
    await story('PUT', `places/${empty}`, { campaignId, note: '  ' })
    kits = await story<PlaceKit[]>('GET', 'places', undefined, { campaignId })
    expect(kits.some(k => k.id === empty)).toBe(false)
  })
})

describe('heat drift, clocks, triggers and champion lines', () => {
  it('warms touched clusters, cools ones idle two sessions, leaves pinned ones alone', async () => {
    const mk = (title: string, heat: string) => story<StoryCluster>('POST', 'clusters', { campaignId, title, heat })
    const touched = await mk('Poked', 'cold')
    const idle = await mk('Idle', 'hot')
    const pinned = await mk('Pinned', 'hot')
    await story('PATCH', `clusters/${pinned.id}`, { heat_pinned: true })
    await story('POST', 'drift', { campaignId, touched: [touched.id] })
    let res = await story<{ changes: { id: number, to: string }[] }>('POST', 'drift', { campaignId, touched: [] })
    const heat = async (id: number) => (await board()).clusters.find(c => c.id === id)!.heat
    expect(await heat(touched.id)).toBe('warm')
    expect(await heat(idle.id)).toBe('warm') // two idle sessions → one step cooler
    expect(await heat(pinned.id)).toBe('hot')
    expect(res.changes.some(c => c.id === idle.id && c.to === 'warm')).toBe(true)
    // Editing it counts as touching: the idle count starts over
    await story('POST', 'drift', { campaignId, touched: [] })
    await story('PATCH', `clusters/${idle.id}`, { notes: 'worked on it' })
    res = await story('POST', 'drift', { campaignId, touched: [] })
    expect(await heat(idle.id)).toBe('warm')
  })

  it('moves a beat to a part of the run sheet by hand', async () => {
    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, title: 'The mill', in_tray: true })
    expect([beat.run_group, beat.run_if]).toEqual([null, null])
    const maybe = await story<StoryBeat>('PATCH', `beats/${beat.id}`, { run_group: 'maybe', run_if: ' If they go ' })
    expect([maybe.run_group, maybe.run_if, maybe.tray_order]).toEqual(['maybe', 'If they go', beat.tray_order])
    const back = await story<StoryBeat>('PATCH', `beats/${beat.id}`, { run_group: 'nonsense', run_if: '' })
    expect([back.run_group, back.run_if]).toEqual([null, null])
  })

  it('keeps a clock in range, stores beat triggers, and wakes a rumor quest when a beat is played', async () => {
    const c = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'Mirelle notices Henry' })
    await story('PATCH', `clusters/${c.id}`, { clock_size: 4, clock_filled: 9, clock_label: 'Tells Cassian' })
    let cl = (await board()).clusters.find(x => x.id === c.id)!
    expect([cl.clock_size, cl.clock_filled, cl.clock_label]).toEqual([4, 4, 'Tells Cassian'])

    const shop = entity('Location', 'Foxglove & Fennel')
    const mirelle = entity('NPC', 'Mirelle')
    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, cluster_id: c.id, title: 'She sees the tattoo', trigger_location_id: shop, trigger_npc_id: mirelle, trigger_note: 'if Henry shows it' })
    expect([beat.trigger_location_name, beat.trigger_npc_name, beat.trigger_note]).toEqual(['Foxglove & Fennel', 'Mirelle', 'if Henry shows it'])
    expect(isArmed(beat, new Set([shop]))).toBe(true)
    expect(isArmed(beat, new Set())).toBe(false)

    const q = await quests<Quest>('POST', '', { campaignId, name: 'The coin', status: 'rumor' })
    await story('PATCH', `clusters/${c.id}`, { quest_id: q.id })
    await story('PATCH', `beats/${beat.id}`, { status: 'played' })
    const meta = JSON.parse((db.prepare('SELECT metadata FROM entities WHERE id = ?').get(q.id) as { metadata: string }).metadata)
    expect(meta.status).toBe('active')
    cl = (await board()).clusters.find(x => x.id === c.id)!
    expect(cl.idle_sessions).toBe(0)
  })

  it('a storyline can be a champion line for one player', async () => {
    const henry = entity('Player', 'Henry Kidd')
    const line = await story<StoryLine>('POST', 'storylines', { campaignId, name: 'The Champion of Umberlee' })
    const updated = await story<StoryLine>('PATCH', `storylines/${line.id}`, { kind: 'champion', player_id: henry })
    expect([updated.kind, updated.player_id]).toEqual(['champion', henry])
  })

  it('a story knows where it sits until you put it somewhere', async () => {
    const c = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'The raven' })
    const sits = async () => {
      const b = await board()
      const now = b.clusters.find(x => x.id === c.id)!
      return [stageOf(now, b.beats.filter(x => x.cluster_id === c.id)), now.status]
    }
    expect(await sits()).toEqual(['simmer', 'active'])
    const beat = await story<StoryBeat>('POST', 'beats', { campaignId, cluster_id: c.id, title: 'It lands', in_tray: true })
    expect(await sits()).toEqual(['wall', 'active'])
    // By hand: the status goes along, and the other way round
    await story('PATCH', `clusters/${c.id}`, { stage: 'done' })
    expect(await sits()).toEqual(['done', 'resolved'])
    await story('PATCH', `clusters/${c.id}`, { status: 'dormant' })
    expect(await sits()).toEqual(['simmer', 'dormant'])
    // Saving the form without a new status leaves it where it is
    await story('PATCH', `clusters/${c.id}`, { title: 'Ravens', status: 'dormant' })
    expect((await sits())[0]).toBe('simmer')
    // Back to sorting itself
    await story('PATCH', `clusters/${c.id}`, { stage: null })
    expect((await sits())[0]).toBe('wall')
    expect((await board()).beats.find(b => b.id === beat.id)!.tray_order).not.toBeNull()
  })

  it('a story keeps the picture you pick, and only a real file name', async () => {
    const c = await story<StoryCluster>('POST', 'clusters', { campaignId, title: 'The Skadovsk', stage: 'wall' })
    expect([c.stage, c.image_url]).toEqual(['wall', null])
    let now = await story<StoryCluster>('PATCH', `clusters/${c.id}`, { image_url: 'ship.jpg' })
    now = await story<StoryCluster>('PATCH', `clusters/${c.id}`, { image_focus: '30 60' })
    expect([now.image_url, now.image_focus]).toEqual(['ship.jpg', '30 60'])
    expect((await story<StoryCluster>('PATCH', `clusters/${c.id}`, { image_focus: '300 x' })).image_focus).toBeNull()
    expect((await story<StoryCluster>('PATCH', `clusters/${c.id}`, { image_url: '../secret.txt' })).image_url).toBeNull()
  })

  it('finds pictures that fit: named in the title, then linked, players last', () => {
    const e = (id: number, name: string, type = 'NPC', image_url: string | null = `${id}.jpg`) => ({ id, name, type, image_url })
    const all = [e(1, 'Henry Kidd', 'Player'), e(2, 'Umberlee'), e(3, 'The Matron of Ravens'), e(4, 'Kellen'), e(5, 'Missing Board', 'Location'), e(6, 'Nobody', 'NPC', null)]
    const pick = (title: string, ids: number[], line = '') => storyPictures(
      { title, location_id: null, quest_id: null, entities: [] },
      [{ location_id: null, entities: all.filter(x => ids.includes(x.id)) }], all, line,
    ).map(x => x.id)
    expect(pick('Umberlee\'s mark', [1, 4])).toEqual([2, 4, 1])
    expect(pick('The raven', [4], 'The Champion of The Raven Matron')).toEqual([3, 4])
    expect(pick('Lost', [1, 6])).toEqual([1])
  })
})
