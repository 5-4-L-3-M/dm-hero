import { defineStore } from 'pinia'
import type { StoryBeat } from '~~/types/story'
import { sceneBlockOf, type TonightBlock, type TonightData, type TonightKind } from '~~/types/tonight'

/** One place with everything about it, every scene in order, or a box at full length */
export type TonightPanel = { kind: 'place', block: number, key: string } | { kind: 'scenes' } | { kind: 'box', block: number }

/** The Tonight page: its boxes, and which scene list each scene is in. */
export const useTonightStore = defineStore('tonight', {
  state: () => ({
    campaignId: null as number | null,
    loading: false,
    blocks: [] as TonightBlock[],
    lastScene: {} as Record<number, number | null>,
    whereabouts: {} as Record<number, number>,
    pinned: [] as number[],
    stocked: [] as number[],
    /** Scenes folded open: still open when you come back to the page */
    openScenes: [] as number[],
    /** What fills the panel on the right */
    panel: null as TonightPanel | null,
  }),

  getters: {
    main: s => s.blocks.filter(b => !b.side && b.kind !== 'ready').sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
    aside: s => s.blocks.filter(b => b.side && b.kind !== 'ready').sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
    /** Lives in Prep; its ticks are kept with the boxes */
    ready: s => s.blocks.find(b => b.kind === 'ready') ?? null,
    lists: s => s.blocks.filter(b => b.kind === 'scenes'),
  },

  actions: {
    async load(campaignId: number | null) {
      if (!campaignId) return
      if (this.campaignId !== campaignId) this.blocks = []
      this.campaignId = campaignId
      this.loading = true
      try {
        const data = await $fetch<TonightData>('/api/tonight', { query: { campaignId } })
        if (this.campaignId === campaignId) Object.assign(this, data)
      }
      finally {
        this.loading = false
      }
    },
    scenesOf(blockId: number): StoryBeat[] {
      return useStoryBoardStore().tray.filter(b => sceneBlockOf(b, this.blocks) === blockId)
    },
    async addBlock(kind: TonightKind, side: boolean, title?: string) {
      const block = await $fetch<TonightBlock>('/api/tonight/blocks', { method: 'POST', body: { campaignId: this.campaignId, kind, side, title } })
      this.blocks.push(block)
      return block
    },
    async change(id: number, patch: Partial<TonightBlock>) {
      const block = this.blocks.find(b => b.id === id)
      if (block) Object.assign(block, patch)
      const saved = await $fetch<TonightBlock>(`/api/tonight/blocks/${id}`, { method: 'PATCH', body: patch })
      if (block) Object.assign(block, saved)
    },
    /** Someone is there, or only connected; there means nowhere else */
    async setHere(blockId: number, placeId: number, personId: number, on: boolean) {
      const block = this.blocks.find(b => b.id === blockId)
      if (!block) return
      const here = Object.fromEntries(Object.entries(block.config.here ?? {}).filter(([k, v]) => !(on && v && k.endsWith(`:${personId}`))))
      await this.change(blockId, { config: { ...block.config, here: { ...here, [`${placeId}:${personId}`]: on } } })
    },
    async remove(id: number) {
      this.blocks = this.blocks.filter(b => b.id !== id)
      await $fetch(`/api/tonight/blocks/${id}`, { method: 'DELETE' })
      await useStoryBoardStore().reload()
    },
    async saveOrder(main: TonightBlock[], side: TonightBlock[]) {
      main.forEach((b, i) => Object.assign(b, { side: false, sort_order: i }))
      side.forEach((b, i) => Object.assign(b, { side: true, sort_order: i }))
      await $fetch('/api/tonight/order', { method: 'POST', body: { main: main.map(b => b.id), side: side.map(b => b.id) } })
    },
    /**
     * A scene dropped into a list. Only that scene moves in the session order:
     * it goes right after the one above it, everyone else stays put.
     */
    async placeScene(beatId: number, blockId: number, inList: number[]) {
      const story = useStoryBoardStore()
      const beat = story.tray.find(b => b.id === beatId)
      if (!beat) return
      const moved = sceneBlockOf(beat, this.blocks) !== blockId
      const tray = story.tray.map(b => b.id).filter(id => id !== beatId)
      const i = inList.indexOf(beatId)
      const above = inList[i - 1]
      const below = inList[i + 1]
      const at = above !== undefined ? tray.indexOf(above) + 1 : below !== undefined ? tray.indexOf(below) : tray.length
      tray.splice(at, 0, beatId)
      if (moved) {
        beat.tonight_block_id = blockId
        await $fetch('/api/tonight/place', { method: 'POST', body: { beatId, blockId } })
      }
      await story.saveOrder({ tray })
    },
  },
})
