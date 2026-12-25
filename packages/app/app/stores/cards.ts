import { defineStore } from 'pinia'
import { DEFAULT_CARD_SLOTS, type CardData, type CardLines, type CardSlot, type NotYet } from '~~/types/cards'

/** People cards and "not yet" notes: one copy of each, read by every screen that shows them. */
export const useCardsStore = defineStore('cards', {
  state: () => ({
    campaignId: null as number | null,
    loaded: false,
    slots: DEFAULT_CARD_SLOTS as CardSlot[],
    cards: {} as Record<number, CardLines>,
    plays: {} as Record<number, string>,
    notYet: [] as NotYet[],
  }),

  getters: {
    notYetOf: state => (id: number) => state.notYet.filter(n => n.entity_id === id),
  },

  actions: {
    async load(campaignId: number | null, force = false) {
      if (!campaignId || (this.loaded && this.campaignId === campaignId && !force)) return
      if (this.campaignId !== campaignId) Object.assign(this, { cards: {}, plays: {}, notYet: [], slots: DEFAULT_CARD_SLOTS })
      this.campaignId = campaignId
      this.loaded = true
      const data = await $fetch<CardData>('/api/cards', { query: { campaignId } }).catch(() => null)
      if (this.campaignId !== campaignId) return
      if (data) Object.assign(this, data)
      else this.loaded = false
    },
    async saveLine(id: number, slot: string, text: string) {
      const before = this.cards[id]
      this.cards[id] = { ...before, [slot]: text }
      try {
        this.cards[id] = await $fetch<CardLines>(`/api/cards/${id}`, { method: 'PATCH', body: { lines: { [slot]: text } } })
      }
      catch (error) {
        this.cards[id] = before ?? {}
        throw error
      }
    },
    async saveSlots(slots: CardSlot[]) {
      this.slots = await $fetch<CardSlot[]>('/api/cards/slots', { method: 'PUT', body: { campaignId: this.campaignId, slots } })
      // A renamed slot can match other words in the descriptions
      await this.load(this.campaignId, true)
    },
    async addNotYet(entityId: number, text: string) {
      this.notYet = await $fetch<NotYet[]>('/api/not-yet', { method: 'POST', body: { entityId, text } })
    },
    async editNotYet(note: NotYet, text: string) {
      note.text = text
      await $fetch(`/api/not-yet/${note.id}`, { method: 'PATCH', body: { text } })
    },
    async removeNotYet(id: number) {
      this.notYet = this.notYet.filter(n => n.id !== id)
      await $fetch(`/api/not-yet/${id}`, { method: 'DELETE' })
    },
  },
})
