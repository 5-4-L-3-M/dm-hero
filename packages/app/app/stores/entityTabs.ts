import { defineStore } from 'pinia'
import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'
import type { RuleRef } from '~~/types/abilities'

/**
 * Entry tabs: entities opened with the eye button sit as tabs in a side panel
 * that stays open on every page, so the DM can click between them quickly.
 *
 * Tabs belong to one campaign and are remembered per campaign in this browser
 * (light convenience only — losing them just means an empty panel).
 */
export interface EntityTab {
  type: EntityPreviewType
  id: number
  name: string
}

/** Most tabs kept open; opening one more drops the oldest that isn't active. */
const MAX_TABS = 20
const STORAGE_PREFIX = 'dmhero.entityTabs.'
/** The pinned DM Screen tab (rules reference) always sits first in the strip */
export const REFERENCE_KEY = 'reference'
/** The tab a page can put next to the entries ("Show all", a calendar day …) */
export const PAGE_KEY = 'page'
/** The tab for a spell, ability or condition: one, and the next click takes its place */
export const RULE_KEY = 'rule'
export interface PageTab { title: string, icon: string, color?: string }
const WIDTH_KEY = 'dmhero.entityTabs.width'
export const PANEL_MIN_WIDTH = 320
export const PANEL_DEFAULT_WIDTH = 460
export const PANEL_WIDE_WIDTH = 720

function savedWidth(): number {
  try {
    const w = Number(localStorage.getItem(WIDTH_KEY))
    return Number.isFinite(w) && w >= PANEL_MIN_WIDTH ? w : PANEL_DEFAULT_WIDTH
  }
  catch {
    return PANEL_DEFAULT_WIDTH
  }
}

export function entityTabKey(tab: Pick<EntityTab, 'type' | 'id'>): string {
  return `${tab.type}:${tab.id}`
}

/** Entity-type names from the database ("NPC", "Location", …) → tab type. */
export function toPreviewType(entityType: string | null | undefined): EntityPreviewType | null {
  const t = (entityType ?? '').toLowerCase()
  return (['npc', 'location', 'item', 'faction', 'lore', 'player', 'quest'] as const).find(x => x === t) ?? null
}

interface Saved { tabs: EntityTab[], activeKey: string | null, open: boolean, wide: boolean }

export const useEntityTabsStore = defineStore('entityTabs', {
  state: () => ({
    tabs: [] as EntityTab[],
    activeKey: null as string | null,
    panelOpen: false,
    wide: false,
    /** Panel width in px (drag its left edge); remembered for every campaign */
    width: PANEL_DEFAULT_WIDTH,
    /** Bumped to open the panel's quick search (Ctrl+O) */
    searchRequest: 0,
    campaignId: null as number | null,
    page: null as PageTab | null,
    rule: null as RuleRef | null,
  }),

  getters: {
    activeTab: state => state.tabs.find(t => entityTabKey(t) === state.activeKey) ?? null,
    count: state => state.tabs.length,
    /** Width actually used: never wider than the window leaves room for */
    panelWidth: (state) => {
      const max = typeof window === 'undefined' ? 1400 : Math.max(PANEL_MIN_WIDTH, window.innerWidth - 360)
      return Math.round(Math.min(Math.max(state.width, PANEL_MIN_WIDTH), max))
    },
  },

  actions: {
    /** Load the saved tabs for a campaign (call when the active campaign changes). */
    useCampaign(campaignId: number | null) {
      if (this.campaignId === campaignId) return
      this.campaignId = campaignId
      this.tabs = []
      this.activeKey = null
      this.rule = null
      this.panelOpen = false
      if (!campaignId) return
      try {
        const raw = localStorage.getItem(STORAGE_PREFIX + campaignId)
        if (!raw) return
        const saved = JSON.parse(raw) as Partial<Saved>
        this.tabs = Array.isArray(saved.tabs)
          ? saved.tabs.filter(t => toPreviewType(t?.type) && Number.isFinite(t?.id)).slice(0, MAX_TABS)
          : []
        this.activeKey = saved.activeKey === REFERENCE_KEY || this.tabs.some(t => entityTabKey(t) === saved.activeKey) ? saved.activeKey! : (this.tabs[0] ? entityTabKey(this.tabs[0]) : null)
        this.panelOpen = !!saved.open && (this.tabs.length > 0 || this.activeKey === REFERENCE_KEY)
        this.width = savedWidth()
        this.wide = this.width >= 600
      }
      catch {
        // storage blocked or unreadable — start empty
      }
    },

    save() {
      if (!this.campaignId) return
      try {
        const data: Saved = { tabs: this.tabs, activeKey: this.activeKey === PAGE_KEY || this.activeKey === RULE_KEY ? null : this.activeKey, open: this.panelOpen, wide: this.wide }
        localStorage.setItem(STORAGE_PREFIX + this.campaignId, JSON.stringify(data))
      }
      catch {
        // storage blocked — tabs still work for this visit
      }
    },

    /** Open (or switch to) an entity's tab and show the panel. background = add the tab, stay where you are. */
    open(type: EntityPreviewType, id: number, name?: string, background = false) {
      const key = entityTabKey({ type, id })
      const existing = this.tabs.find(t => entityTabKey(t) === key)
      if (existing) {
        if (name) existing.name = name
      }
      else {
        this.tabs.push({ type, id, name: name ?? '' })
        while (this.tabs.length > MAX_TABS) {
          const dropAt = this.tabs.findIndex(t => entityTabKey(t) !== key)
          this.tabs.splice(dropAt, 1)
        }
      }
      if (!background || !this.panelOpen || !this.activeKey) this.activeKey = key
      this.panelOpen = true
      this.save()
    },

    openRule(rule: RuleRef) {
      this.rule = rule
      this.activeKey = RULE_KEY
      this.panelOpen = true
    },
    closeRule() {
      this.rule = null
      this.leave(RULE_KEY)
    },
    openPage(page: PageTab) {
      this.page = page
      this.activeKey = PAGE_KEY
      this.panelOpen = true
    },
    /** The page's tab is there already: bring it to the front, and the panel with it */
    showPage() {
      if (!this.page) return
      this.activeKey = PAGE_KEY
      this.panelOpen = true
    },
    /** Back to the entries; the panel closes when there are none */
    closePage() {
      this.page = null
      this.leave(PAGE_KEY)
    },
    /** This tab is gone: on to the first entry */
    leave(key: string) {
      if (this.activeKey !== key) return
      this.activeKey = this.tabs[0] ? entityTabKey(this.tabs[0]) : null
      if (!this.activeKey) this.panelOpen = false
      this.save()
    },

    activate(key: string) {
      if (key !== REFERENCE_KEY && !(key === PAGE_KEY && this.page) && !(key === RULE_KEY && this.rule) && !this.tabs.some(t => entityTabKey(t) === key)) return
      this.activeKey = key
      this.save()
    },

    /** Keep the tab label in sync once the entity has loaded (renames included). */
    rename(type: EntityPreviewType, id: number, name: string) {
      const tab = this.tabs.find(t => t.type === type && t.id === id)
      if (tab && tab.name !== name) {
        tab.name = name
        this.save()
      }
    },

    close(key: string) {
      const i = this.tabs.findIndex(t => entityTabKey(t) === key)
      if (i === -1) return
      this.tabs.splice(i, 1)
      if (this.activeKey === key) {
        const next = this.tabs[i] ?? this.tabs[i - 1] ?? null
        this.activeKey = next ? entityTabKey(next) : null
      }
      if (!this.activeKey) this.panelOpen = false
      this.save()
    },

    /** Open the panel on the pinned DM Screen */
    openReference() {
      this.activeKey = REFERENCE_KEY
      this.panelOpen = true
      this.save()
    },

    closeAll() {
      this.tabs = []
      this.page = null
      this.rule = null
      this.activeKey = this.activeKey === REFERENCE_KEY ? REFERENCE_KEY : null
      this.panelOpen = this.activeKey === REFERENCE_KEY
      this.save()
    },

    /** Open / close the panel (it can be open with no tabs, to search) */
    setPanelOpen(open: boolean) {
      this.panelOpen = open
      this.save()
    },

    /** Open the panel with its search focused (Ctrl+O, Obsidian-style) */
    openSearch() {
      this.panelOpen = true
      this.searchRequest++
    },

    setWidth(width: number, persist = true) {
      this.width = Math.max(PANEL_MIN_WIDTH, Math.round(width))
      this.wide = this.width >= 600
      if (!persist) return
      try {
        localStorage.setItem(WIDTH_KEY, String(this.width))
      }
      catch {
        // storage blocked — width holds for this visit
      }
    },

    toggleWide() {
      this.setWidth(this.wide ? PANEL_DEFAULT_WIDTH : PANEL_WIDE_WIDTH)
      this.save()
    },
  },
})
