import { defineStore } from 'pinia'
import type {
  LinkedEntity, MapNodeKind, Quest, Questline, StoryBeat, StoryMap, StoryMapEdge, StoryMapNode, StoryBoard, StoryBoardSettings, StoryClock, StoryCluster, StoryLine,
} from '~~/types/story'
import { nearbyLocationIds } from '~~/types/story'

/**
 * Story Board state for the active campaign: storylines, clusters, beats
 * (the sparks shelf = beats without a cluster, the tray = beats with a
 * tray_order), quests and the linkable entries. Changes are saved straight
 * away; the board reloads after anything that moves several rows.
 */
export const useStoryBoardStore = defineStore('storyBoard', {
  state: () => ({
    campaignId: null as number | null,
    loading: false,
    board: null as StoryBoard | null,
    entities: [] as LinkedEntity[],
    locations: [] as { id: number, name: string, parent_id: number | null }[],
    quests: [] as Quest[],
    /** Story map: cards and arrows */
    map: { nodes: [], edges: [] } as StoryMap,
    /** Standalone clocks (scene / session timers, no faction) */
    clocks: [] as StoryClock[],
    /** Bumped whenever a quest is saved, so open side-panel tabs reload */
    questVersion: 0,
  }),

  getters: {
    storylines: s => s.board?.storylines ?? [],
    /** Board clusters and beats (the archive is kept out; see archivedClusters / archivedBeats) */
    clusters: s => (s.board?.clusters ?? []).filter(c => !c.archived),
    beats(s): StoryBeat[] {
      const hidden = new Set((s.board?.clusters ?? []).filter(c => c.archived).map(c => c.id))
      return (s.board?.beats ?? []).filter(b => !b.archived && !(b.cluster_id && hidden.has(b.cluster_id)))
    },
    archivedClusters: s => (s.board?.clusters ?? []).filter(c => c.archived),
    archivedBeats: s => (s.board?.beats ?? []).filter(b => b.archived),
    /** Quests not in the archive */
    activeQuests: s => s.quests.filter(q => !q.archived),
    questlines: (s): Questline[] => s.board?.questlines ?? [],
    settings: (s): StoryBoardSettings => s.board?.settings ?? { color_by: 'storyline', party_location_id: null, group_by: 'storyline', compact: false, acts: null, rep_consequences: true, rep_rumors: true, palette: { custom: [], hidden: [] } },
    sparks(): StoryBeat[] {
      return this.beats.filter(b => b.cluster_id === null)
    },
    tray(): StoryBeat[] {
      return this.beats.filter(b => b.tray_order !== null).sort((a, b) => a.tray_order! - b.tray_order!)
    },
    /** Clocks running now, in their order */
    liveClocks: (s): StoryClock[] => s.clocks.filter(c => !c.cleared),
    /** Clocks put away after play (bring back or delete) */
    clearedClocks: (s): StoryClock[] => s.clocks.filter(c => c.cleared),
    entityById: (s) => {
      const byId = new Map(s.entities.map(e => [e.id, e]))
      return (id: number | null | undefined) => id ? byId.get(id) : undefined
    },
    players: (s): LinkedEntity[] => s.entities.filter(e => e.type === 'Player'),
    nearby(): Set<number> {
      return nearbyLocationIds(this.settings.party_location_id, this.locations)
    },
  },

  actions: {
    async load(campaignId: number | null, force = false) {
      if (!campaignId) {
        this.campaignId = null
        this.board = null
        return
      }
      if (this.campaignId === campaignId && this.board && !force) return
      this.campaignId = campaignId
      this.loading = true
      try {
        const [board, linkable, quests, map, clocks] = await Promise.all([
          $fetch<StoryBoard>('/api/story/board', { query: { campaignId } }),
          $fetch<{ entities: LinkedEntity[], locations: { id: number, name: string, parent_id: number | null }[] }>('/api/story/entities', { query: { campaignId } }),
          $fetch<Quest[]>('/api/quests', { query: { campaignId } }),
          $fetch<StoryMap>('/api/story/map', { query: { campaignId } }).catch(() => ({ nodes: [], edges: [] })),
          $fetch<StoryClock[]>('/api/story/clocks', { query: { campaignId } }).catch(() => [] as StoryClock[]),
        ])
        if (this.campaignId !== campaignId) return
        this.board = board
        this.entities = linkable.entities
        this.locations = linkable.locations
        this.quests = quests
        this.map = map
        this.clocks = clocks
      }
      finally {
        this.loading = false
      }
    },

    async reload() {
      if (this.campaignId) await this.load(this.campaignId, true)
    },

    beatsOf(clusterId: number): StoryBeat[] {
      return this.beats.filter(b => b.cluster_id === clusterId)
    },

    // --- settings -------------------------------------------------------
    async saveSettings(changes: Partial<StoryBoard['settings']>) {
      if (!this.board || !this.campaignId) return
      Object.assign(this.board.settings, changes)
      this.board.settings = await $fetch<StoryBoard['settings']>('/api/story/settings', { method: 'PATCH', body: { campaignId: this.campaignId, ...changes } })
    },

    // --- storylines ------------------------------------------------------
    async addStoryline(name: string, color?: number) {
      const line = await $fetch<StoryLine>('/api/story/storylines', { method: 'POST', body: { campaignId: this.campaignId, name, color } })
      this.board?.storylines.push(line)
      return line
    },
    async updateStoryline(id: number, changes: Partial<StoryLine>) {
      const line = await $fetch<StoryLine>(`/api/story/storylines/${id}`, { method: 'PATCH', body: changes })
      const i = this.storylines.findIndex(s => s.id === id)
      if (i >= 0 && this.board) this.board.storylines[i] = line
    },
    /** New order for the storylines (lanes, filters and pickers follow it) */
    async reorderStorylines(ids: number[]) {
      if (!this.board) return
      const byId = new Map(this.board.storylines.map(l => [l.id, l]))
      this.board.storylines = ids.map((id, i) => ({ ...byId.get(id)!, sort_order: i })).filter(l => l.id)
      await Promise.all(ids.map((id, i) => $fetch(`/api/story/storylines/${id}`, { method: 'PATCH', body: { sort_order: i } })))
    },
    async deleteStoryline(id: number) {
      await $fetch(`/api/story/storylines/${id}`, { method: 'DELETE' })
      await this.reload()
    },

    // --- standalone clocks ---------------------------------------------
    clocksOfBeat(beatId: number): StoryClock[] {
      return this.liveClocks.filter(c => c.beat_id === beatId)
    },
    async addClock(data: { label: string, clock_size?: number, beat_id?: number | null, note?: string | null }) {
      const clock = await $fetch<StoryClock>('/api/story/clocks', { method: 'POST', body: { campaignId: this.campaignId, ...data } })
      this.clocks.push(clock)
      this.sortClocks()
      return clock
    },
    async updateClock(id: number, changes: Partial<Pick<StoryClock, 'label' | 'note' | 'clock_size' | 'clock_filled' | 'beat_id' | 'cleared' | 'sort_order'>>) {
      const local = this.clocks.find(c => c.id === id)
      if (local) Object.assign(local, changes)
      const clock = await $fetch<StoryClock>(`/api/story/clocks/${id}`, { method: 'PATCH', body: changes })
      const i = this.clocks.findIndex(c => c.id === id)
      if (i >= 0) this.clocks[i] = clock
      this.sortClocks()
    },
    /** One segment forward (+1) or back (-1) */
    async tickClock(id: number, by: number) {
      const c = this.clocks.find(x => x.id === id)
      if (!c) return
      await this.updateClock(id, { clock_filled: Math.max(0, Math.min(c.clock_size, c.clock_filled + by)) })
    },
    async deleteClock(id: number) {
      this.clocks = this.clocks.filter(c => c.id !== id)
      await $fetch(`/api/story/clocks/${id}`, { method: 'DELETE' })
    },
    /** Put every running clock away (after a session) */
    async clearAllClocks() {
      if (!this.campaignId) return
      this.clocks = await $fetch<StoryClock[]>('/api/story/clocks/clear', { method: 'POST', body: { campaignId: this.campaignId } })
    },
    sortClocks() {
      this.clocks.sort((a, b) => Number(a.cleared) - Number(b.cleared) || a.sort_order - b.sort_order || a.id - b.id)
    },

    // --- story map -------------------------------------------------------
    async loadMap() {
      if (this.campaignId) this.map = await $fetch<StoryMap>('/api/story/map', { query: { campaignId: this.campaignId } })
    },
    async addMapNode(kind: MapNodeKind, refId: number, x: number, y: number, act: number | null = null) {
      const node = await $fetch<StoryMapNode>('/api/story/map/nodes', { method: 'POST', body: { campaignId: this.campaignId, kind, ref_id: refId, x, y, act } })
      const i = this.map.nodes.findIndex(n => n.id === node.id)
      if (i >= 0) this.map.nodes[i] = node
      else this.map.nodes.push(node)
      return node
    },
    async moveMapNode(id: number, x: number, y: number) {
      const n = this.map.nodes.find(x => x.id === id)
      if (n) Object.assign(n, { x, y })
      await $fetch(`/api/story/map/nodes/${id}`, { method: 'PATCH', body: { x, y } })
    },
    async setMapNodeAct(id: number, act: number | null) {
      const n = this.map.nodes.find(x => x.id === id)
      if (n) n.act = act
      await $fetch(`/api/story/map/nodes/${id}`, { method: 'PATCH', body: { act } })
    },
    async removeMapNode(id: number) {
      this.map.nodes = this.map.nodes.filter(n => n.id !== id)
      this.map.edges = this.map.edges.filter(e => e.from_node !== id && e.to_node !== id)
      await $fetch(`/api/story/map/nodes/${id}`, { method: 'DELETE' })
    },
    async saveMapPositions(nodes: { id: number, x: number, y: number }[]) {
      for (const p of nodes) {
        const n = this.map.nodes.find(x => x.id === p.id)
        if (n) Object.assign(n, { x: p.x, y: p.y })
      }
      await $fetch('/api/story/map/positions', { method: 'POST', body: { campaignId: this.campaignId, nodes } })
    },
    async addMapEdge(from: number, to: number, label: string | null = null) {
      const edge = await $fetch<StoryMapEdge>('/api/story/map/edges', { method: 'POST', body: { campaignId: this.campaignId, from_node: from, to_node: to, label } })
      const i = this.map.edges.findIndex(e => e.id === edge.id)
      if (i >= 0) this.map.edges[i] = edge
      else this.map.edges.push(edge)
    },
    async updateMapEdge(id: number, changes: Partial<Pick<StoryMapEdge, 'label' | 'kind'>>) {
      const edge = await $fetch<StoryMapEdge>(`/api/story/map/edges/${id}`, { method: 'PATCH', body: changes })
      const i = this.map.edges.findIndex(e => e.id === id)
      if (i >= 0) this.map.edges[i] = edge
    },
    async removeMapEdge(id: number) {
      this.map.edges = this.map.edges.filter(e => e.id !== id)
      await $fetch(`/api/story/map/edges/${id}`, { method: 'DELETE' })
    },

    // --- clusters --------------------------------------------------------
    async addCluster(data: Partial<StoryCluster>) {
      const cluster = await $fetch<StoryCluster>('/api/story/clusters', { method: 'POST', body: { campaignId: this.campaignId, ...data } })
      this.board?.clusters.push(cluster)
      return cluster
    },
    async updateCluster(id: number, changes: Partial<StoryCluster>) {
      const local = this.board?.clusters.find(c => c.id === id)
      if (local) Object.assign(local, changes)
      const cluster = await $fetch<StoryCluster>(`/api/story/clusters/${id}`, { method: 'PATCH', body: changes })
      const i = this.board?.clusters.findIndex(c => c.id === id) ?? -1
      if (i >= 0 && this.board) this.board.clusters[i] = cluster
      // Archiving takes its beats out of the tray
      if ('archived' in changes) await this.reload()
    },
    /** Put a whole cluster's open beats into the next-session tray (or take them all out) */
    async clusterToTray(id: number, on: boolean) {
      await $fetch(`/api/story/clusters/${id}`, { method: 'PATCH', body: { in_tray: on } })
      await this.reload()
    },
    async deleteCluster(id: number, withBeats = false) {
      await $fetch(`/api/story/clusters/${id}`, { method: 'DELETE', query: { withBeats } })
      await this.reload()
    },

    // --- beats -----------------------------------------------------------
    async addBeat(data: Partial<StoryBeat> & { entity_ids?: number[], in_tray?: boolean }) {
      const beat = await $fetch<StoryBeat>('/api/story/beats', { method: 'POST', body: { campaignId: this.campaignId, ...data } })
      this.board?.beats.push(beat)
      return beat
    },
    async updateBeat(id: number, changes: Partial<StoryBeat> & { entity_ids?: number[], in_tray?: boolean }) {
      const beat = await $fetch<StoryBeat>(`/api/story/beats/${id}`, { method: 'PATCH', body: changes })
      const i = this.board?.beats.findIndex(b => b.id === id) ?? -1
      if (i >= 0 && this.board) this.board.beats[i] = beat
      return beat
    },
    /** Skip a scene for now (or bring it back): it keeps its place, nothing is played or removed */
    async setSkipped(beat: StoryBeat, skipped: boolean) {
      beat.skipped = skipped // shown right away
      try {
        await this.updateBeat(beat.id, { skipped })
      }
      catch (error) {
        beat.skipped = !skipped
        throw error
      }
    },
    async deleteBeat(id: number) {
      await $fetch(`/api/story/beats/${id}`, { method: 'DELETE' })
      if (this.board) this.board.beats = this.board.beats.filter(b => b.id !== id)
      // Its clocks stay, unlinked
      for (const c of this.clocks) if (c.beat_id === id) Object.assign(c, { beat_id: null, beat_title: null })
    },

    /** Save drag & drop: new beat order per list (null = sparks), cluster order, tray order. */
    async saveOrder(order: { clusters?: number[], lists?: { clusterId: number | null, beatIds: number[] }[], tray?: number[] }) {
      if (!this.board) return
      // Apply locally first so the board doesn't jump back
      for (const list of order.lists ?? []) {
        list.beatIds.forEach((id, i) => {
          const b = this.beats.find(x => x.id === id)
          if (b) {
            b.cluster_id = list.clusterId
            b.sort_order = i
          }
        })
      }
      order.clusters?.forEach((id, i) => {
        const c = this.clusters.find(x => x.id === id)
        if (c) c.sort_order = i
      })
      if (order.tray) {
        for (const b of this.beats) {
          const i = order.tray.indexOf(b.id)
          b.tray_order = i >= 0 ? i : null
        }
      }
      this.board.beats.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      this.board.clusters.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      await $fetch('/api/story/order', { method: 'POST', body: { campaignId: this.campaignId, ...order } })
    },

    // --- quests ----------------------------------------------------------
    /** Once per session: clusters something happened in warm up, idle ones cool after two sessions */
    async drift(touched: number[]) {
      const res = await $fetch<{ changes: Array<{ id: number, title: string, from: string, to: string }> }>('/api/story/drift', { method: 'POST', body: { campaignId: this.campaignId, touched } })
      await this.reload()
      return res.changes
    },
    async loadQuests() {
      if (!this.campaignId) return
      this.quests = await $fetch<Quest[]>('/api/quests', { query: { campaignId: this.campaignId } })
    },
    async saveQuest(id: number | null, data: Partial<Quest>) {
      const quest = id
        ? await $fetch<Quest>(`/api/quests/${id}`, { method: 'PATCH', body: data })
        : await $fetch<Quest>('/api/quests', { method: 'POST', body: { campaignId: this.campaignId, ...data } })
      const i = this.quests.findIndex(q => q.id === quest.id)
      if (i >= 0) this.quests[i] = quest
      else this.quests.push(quest)
      if (!id) this.entities.push({ id: quest.id, name: quest.name, type: 'Quest' })
      this.questVersion++
      return quest
    },
    /** Put a quest in the archive (hidden from the quest board) or take it out */
    async setQuestArchived(id: number, archived: boolean) {
      await $fetch(`/api/entities/${id}/archive`, { method: 'PATCH', body: { archive: archived } })
      const q = this.quests.find(x => x.id === id)
      if (q) q.archived = archived
      this.questVersion++
    },
    async deleteQuest(id: number) {
      await $fetch(`/api/quests/${id}`, { method: 'DELETE' })
      this.quests = this.quests.filter(q => q.id !== id)
      this.entities = this.entities.filter(e => e.id !== id)
    },
  },
})
