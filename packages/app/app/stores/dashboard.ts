import { defineStore } from 'pinia'
import type { DashboardCard, DashboardTab } from '~~/types/dashboard'

/** The DM's dashboard tabs and the cards on each, saved per campaign. */
export const useDashboardStore = defineStore('dashboard', {
  state: () => ({
    campaignId: null as number | null,
    tabs: [] as DashboardTab[],
    layouts: {} as Record<string, DashboardCard[]>,
  }),

  actions: {
    useCampaign(campaignId: number) {
      if (this.campaignId === campaignId) return
      this.campaignId = campaignId
      this.layouts = {}
      this.tabs = []
    },
    async loadTabs(campaignId: number) {
      this.useCampaign(campaignId)
      const tabs = await $fetch<DashboardTab[]>('/api/dashboard/tabs', { query: { campaignId } })
      if (this.campaignId === campaignId) this.tabs = tabs
    },
    async saveTabs(tabs: DashboardTab[]) {
      if (!this.campaignId) return
      const before = this.tabs
      this.tabs = tabs
      try {
        this.tabs = await $fetch<DashboardTab[]>('/api/dashboard/tabs', { method: 'PUT', body: { campaignId: this.campaignId, tabs } })
      }
      catch (error) {
        this.tabs = before
        throw error
      }
    },
    async load(campaignId: number | null, board: string, force = false) {
      if (!campaignId) return
      this.useCampaign(campaignId)
      if (this.layouts[board] && !force) return
      this.layouts[board] = await $fetch<DashboardCard[]>('/api/dashboard', { query: { campaignId, board } })
    },
    async save(board: string, layout: DashboardCard[]) {
      if (!this.campaignId) return
      this.layouts[board] = layout
      await $fetch('/api/dashboard', { method: 'PUT', body: { campaignId: this.campaignId, board, layout } })
    },
    async reset(board: string) {
      if (!this.campaignId) return
      this.layouts[board] = await $fetch<DashboardCard[]>('/api/dashboard', { method: 'DELETE', query: { campaignId: this.campaignId, board } })
    },
  },
})
