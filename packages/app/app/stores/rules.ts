import { defineStore } from 'pinia'
import { ruleKey, type RuleDetail, type RuleIndexData, type RuleRef } from '~~/types/abilities'

/** Spells, abilities and conditions: who has what, and the full text of each once it's asked for */
export const useRulesStore = defineStore('rules', {
  state: () => ({
    campaignId: null as number | null,
    index: { champions: [], notes: [], official: [] } as RuleIndexData,
    details: {} as Record<string, RuleDetail>,
    /** Opened from inside a dialog, where the side panel is out of reach */
    peek: null as RuleRef | null,
  }),

  getters: {
    abilitiesOf: state => (id: number | null | undefined) => state.index.champions.find(c => c.id === id)?.abilities ?? [],
    detailOf: state => (ref: RuleRef) => state.details[detailKey(ref)] ?? null,
  },

  actions: {
    async load(campaignId: number | null) {
      if (!campaignId) return
      if (this.campaignId !== campaignId) this.$patch({ campaignId, details: {}, index: { champions: [], notes: [], official: [] } })
      const data = await $fetch<RuleIndexData>('/api/abilities', { query: { campaignId } }).catch(() => null)
      if (!data || this.campaignId !== campaignId) return
      this.index = data
      // A sheet may have changed
      this.details = {}
    },
    async loadDetail(ref: RuleRef) {
      if (!this.campaignId || ref.level !== undefined || this.details[detailKey(ref)]) return
      const detail = await $fetch<RuleDetail>('/api/abilities/one', { query: { campaignId: this.campaignId, name: ref.name, owner: ref.owner, kind: ref.kind } }).catch(() => null)
      if (detail) this.details[detailKey(ref)] = detail
    },
    async saveNote(ref: RuleRef, text: string) {
      await $fetch('/api/abilities/note', { method: 'PUT', body: { campaignId: this.campaignId, name: ref.name, text } })
      await this.load(this.campaignId)
      await this.loadDetail(ref)
    },
  },
})

const detailKey = (ref: RuleRef) => `${ruleKey(ref.name)}|${ref.owner ?? ''}|${ref.kind ?? ''}`
