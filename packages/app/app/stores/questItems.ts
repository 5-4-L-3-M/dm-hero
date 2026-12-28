import { defineStore } from 'pinia'
import type { QuestItem } from '~~/types/loot'

/** Which items matter to a quest: the same mark on them in shops, bags, loot and lists */
export const useQuestItemsStore = defineStore('questItems', {
  state: () => ({ campaignId: null as number | null, items: [] as QuestItem[] }),
  getters: {
    of: s => (itemId: number | null | undefined) => s.items.find(i => i.item_id === itemId) ?? null,
    forQuest: s => (questId: number) => s.items.filter(i => i.quest_id === questId),
  },
  actions: {
    async load(campaignId: number | null, force = false) {
      if (!campaignId || (this.campaignId === campaignId && !force)) return
      if (this.campaignId !== campaignId) this.items = []
      this.campaignId = campaignId
      const items = await $fetch<QuestItem[]>('/api/quest-items' as string, { query: { campaignId } }).catch(() => null)
      if (items && this.campaignId === campaignId) this.items = items
    },
    /** quest: its id, null = no quest picked yet, false = not a quest item */
    async mark(target: { item?: number | null, shop?: number }, quest: number | null | false) {
      const path = target.item ? target.item : `shop/${target.shop}`
      const r = await $fetch<{ item_id: number | null }>(`/api/quest-items/${path}` as string, { method: 'PUT', body: { on: quest !== false, quest_id: quest || null } })
      await this.load(this.campaignId, true)
      return r.item_id
    },
  },
})
