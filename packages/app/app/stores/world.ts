import { defineStore } from 'pinia'
import type { BigWorld, Board, BoardCard, Decision, HarvestItem, Mark, MarkTarget, Truth, WorldBook } from '~~/types/bigWorld'

interface Rows { boards: Board, truths: Truth, decisions: Decision, harvest: HarvestItem }
type List = keyof Rows

/** Boards, books, truth cards, idea/canon/locked marks, open decisions and what was made up at the table */
export const useWorldStore = defineStore('world', {
  state: () => ({
    campaignId: null as number | null,
    loaded: false,
    boards: [] as Board[],
    books: [] as WorldBook[],
    truths: [] as Truth[],
    marks: [] as BigWorld['marks'],
    decisions: [] as Decision[],
    harvest: [] as HarvestItem[],
  }),

  getters: {
    markOf: s => (target: MarkTarget, id: number) => s.marks.find(m => m.target === target && m.target_id === id) ?? null,
    waiting: s => s.decisions.filter(d => d.state === 'open'),
    later: s => s.decisions.filter(d => d.state === 'later'),
    fresh: s => s.harvest.filter(h => h.state === 'new'),
  },

  actions: {
    async load(campaignId: number | null, force = false) {
      if (!campaignId || (this.campaignId === campaignId && this.loaded && !force)) return
      if (this.campaignId !== campaignId) this.$reset()
      this.campaignId = campaignId
      const data = await $fetch<BigWorld>('/api/world', { query: { campaignId } })
      if (this.campaignId !== campaignId) return
      Object.assign(this, data)
      this.loaded = true
    },
    reload() {
      return this.load(this.campaignId, true)
    },

    async add<K extends List>(list: K, data: Partial<Rows[K]>): Promise<number> {
      const { id } = await $fetch<{ id: number }>(`/api/world/${list}`, { method: 'POST', body: { campaignId: this.campaignId, ...data } })
      await this.reload()
      return id
    },
    /** Shown at once; the saved copy comes back when something linked changed */
    async change<K extends List>(list: K, id: number, patch: Partial<Rows[K]>) {
      const row = (this[list] as Array<{ id: number }>).find(x => x.id === id)
      if (row) Object.assign(row, patch)
      await $fetch(`/api/world/${list}/${id}` as string, { method: 'PATCH', body: patch })
      if ('entity_id' in patch) await this.reload()
    },
    async remove(list: List, id: number) {
      this.$patch({ [list]: (this[list] as Array<{ id: number }>).filter(x => x.id !== id) })
      await $fetch(`/api/world/${list}/${id}` as string, { method: 'DELETE' })
    },

    async addCard(boardId: number, data: Partial<BoardCard>) {
      await $fetch('/api/world/cards', { method: 'POST', body: { board_id: boardId, ...data } })
      await this.reload()
    },
    async changeCard(card: BoardCard, patch: Partial<BoardCard>) {
      Object.assign(card, patch)
      await $fetch(`/api/world/cards/${card.id}`, { method: 'PATCH', body: patch })
      if ('entity_id' in patch || 'board_id' in patch) await this.reload()
    },
    async removeCard(card: BoardCard) {
      const board = this.boards.find(b => b.id === card.board_id)
      if (board) board.cards = board.cards.filter(c => c.id !== card.id)
      await $fetch(`/api/world/cards/${card.id}`, { method: 'DELETE' })
    },
    async orderCards(board: Board, cards: BoardCard[]) {
      board.cards = cards
      await Promise.all(cards.map((c, i) => (c.sort_order === i ? null : this.changeCard(c, { sort_order: i }))))
    },

    /** null = no mark */
    async mark(target: MarkTarget, id: number, state: Mark | null, source: string | null = null) {
      this.marks = this.marks.filter(m => !(m.target === target && m.target_id === id))
      if (state) this.marks.push({ target, target_id: id, state, source, updated_at: new Date().toISOString() })
      await $fetch('/api/world/marks', { method: 'PUT', body: { target, id, state, source } })
    },

    async changeBook(id: number, patch: { name?: string, home_id?: number | null, map_id?: number | null, color?: string, rules?: string }) {
      await $fetch(`/api/roster/books/${id}`, { method: 'PATCH', body: patch })
      await this.reload()
    },
  },
})
