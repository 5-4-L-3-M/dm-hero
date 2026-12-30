import { defineStore } from 'pinia'
import { WIDE, type CardString, type LiveBoard, type BoardShop, type PlayerBoard, type PlayerBoards, type PlayerCard } from '~~/types/player-board'
import type { TradeDraft } from '~~/types/shop'

/** The color used last is the next one's too; kept on this computer */
const LAST = 'dmhero.board.'
const lastColor = (of: 'pin' | 'string') => localStorage.getItem(LAST + of) || null
const keepColor = (of: 'pin' | 'string', color: string | null) => localStorage.setItem(LAST + of, color ?? '')

/** The boards players see where the map is, and what waits On deck */
export const usePlayerBoardStore = defineStore('playerBoard', {
  state: () => ({
    campaignId: null as number | null,
    loaded: false,
    boards: [] as PlayerBoard[],
    cards: [] as PlayerCard[],
    strings: [] as CardString[],
    live: null as LiveBoard | null,
    page: null as number | null,
    shops: [] as BoardShop[],
    ratio: WIDE,
  }),

  getters: {
    on: s => (boardId: number) => s.cards.filter(c => c.board_id === boardId),
    deck: s => s.cards.filter(c => c.board_id === null),
    isLive: s => (kind: LiveBoard['kind'], id: number) => s.live?.kind === kind && s.live.board_id === id,
  },

  actions: {
    async load(campaignId: number | null, force = false) {
      if (!campaignId || (this.campaignId === campaignId && this.loaded && !force)) return
      if (this.campaignId !== campaignId) this.$reset()
      this.campaignId = campaignId
      const data = await $fetch<PlayerBoards>('/api/player-board' as string, { query: { campaignId } })
      if (this.campaignId !== campaignId) return
      Object.assign(this, data)
      this.loaded = true
    },

    /** null = the map again */
    async show(live: LiveBoard | null) {
      this.live = live
      this.page = null
      const now = await $fetch<{ live: LiveBoard | null }>('/api/player-board/live' as string, { method: 'POST', body: { campaignId: this.campaignId, ...(live ?? { kind: 'map' }) } })
      this.live = now.live
    },

    /** Holds one written page up in front of it all; null takes it down */
    async showPage(id: number | null) {
      const now = await $fetch<{ page: number | null, shown_at: string | null }>('/api/player-board/page' as string, { method: 'POST', body: { campaignId: this.campaignId, document_id: id } })
      this.page = now.page
      return now.shown_at
    },

    /** Players have seen it, or not after all */
    async markPage(id: number, seen: boolean) {
      return (await $fetch<{ shown_at: string | null }>(`/api/player-board/page/${id}` as string, { method: 'PATCH', body: { seen } })).shown_at
    },

    async addShop(id: number) {
      this.shops = await $fetch<BoardShop[]>('/api/player-board/shops' as string, { method: 'POST', body: { campaignId: this.campaignId, location_id: id } })
    },
    /** Its name on or off, and what's happening at the counter */
    async tellShop(id: number, patch: { show_name?: boolean, trade?: TradeDraft | null, said?: { shop_item_id: number, player_id: number, count: number, paid: number } }) {
      const shop = this.shops.find(s => s.id === id)
      if (shop && patch.show_name !== undefined) shop.show_name = patch.show_name
      await $fetch(`/api/player-board/shops/${id}` as string, { method: 'PATCH', body: patch })
    },
    async removeShop(id: number) {
      await $fetch(`/api/player-board/shops/${id}` as string, { method: 'DELETE' })
      await this.load(this.campaignId, true)
    },

    async addBoard(name: string) {
      const { id } = await $fetch<{ id: number }>('/api/player-board/boards' as string, { method: 'POST', body: { campaignId: this.campaignId, name } })
      await this.load(this.campaignId, true)
      return id
    },
    async changeBoard(id: number, patch: Partial<PlayerBoard>) {
      const board = this.boards.find(b => b.id === id)
      // A look puts the picture away
      if (board) Object.assign(board, 'look' in patch ? { image: null } : {}, patch)
      await $fetch(`/api/player-board/boards/${id}` as string, { method: 'PATCH', body: patch })
    },
    async removeBoard(id: number) {
      await $fetch(`/api/player-board/boards/${id}` as string, { method: 'DELETE' })
      await this.load(this.campaignId, true)
    },

    async addCard(card: Partial<PlayerCard>) {
      const made = await $fetch<PlayerCard>('/api/player-board/cards' as string, { method: 'POST', body: { campaignId: this.campaignId, pin: lastColor('pin'), ...card } })
      this.cards.push(made)
      return made
    },
    /** Shown at once, saved behind it */
    async changeCard(id: number, patch: Partial<PlayerCard>) {
      const card = this.cards.find(c => c.id === id)
      if (!card) return
      const moved = 'board_id' in patch && patch.board_id !== card.board_id
      if ('pin' in patch) keepColor('pin', patch.pin ?? null)
      Object.assign(card, patch)
      if (moved) this.strings = this.strings.filter(s => s.a !== id && s.b !== id)
      const saved = await $fetch<PlayerCard>(`/api/player-board/cards/${id}` as string, { method: 'PATCH', body: patch })
      // Only what this save was about: the rest may have moved on by now
      for (const key of [...Object.keys(patch), ...(moved ? ['x', 'y', 'z'] : []), ...('entity_id' in patch ? ['entity_name', 'entity_type', 'entity_image', 'info', 'show_name', 'show_info'] : [])] as (keyof PlayerCard)[]) Object.assign(card, { [key]: saved[key] })
    },
    toDeck(id: number) {
      return this.changeCard(id, { board_id: null })
    },
    /** Hands back what brings it back */
    async removeCard(id: number): Promise<() => Promise<void>> {
      const card = this.cards.find(c => c.id === id)!
      const strings = this.strings.filter(s => s.a === id || s.b === id)
      this.cards = this.cards.filter(c => c.id !== id)
      this.strings = this.strings.filter(s => !strings.includes(s))
      await $fetch(`/api/player-board/cards/${id}` as string, { method: 'DELETE' })
      return async () => {
        const back = await this.addCard(card)
        for (const s of strings) await this.tie(s.a === id ? back.id : s.a, s.b === id ? back.id : s.b, s.color)
      }
    },

    async tie(a: number, b: number, color = lastColor('string')) {
      const made = await $fetch<CardString>('/api/player-board/strings' as string, { method: 'POST', body: { a, b, color } })
      if (!this.strings.some(s => s.id === made.id)) this.strings.push(made)
    },
    async colorString(id: number, color: string) {
      keepColor('string', color)
      const string = this.strings.find(s => s.id === id)
      if (string) string.color = color
      await $fetch(`/api/player-board/strings/${id}` as string, { method: 'PATCH', body: { color } })
    },
    async cut(id: number) {
      this.strings = this.strings.filter(s => s.id !== id)
      await $fetch(`/api/player-board/strings/${id}` as string, { method: 'DELETE' })
    },
  },
})
