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
  /** Opened on purpose: a plain click never takes its place */
  kept?: boolean
  /** Pinned and grouped tabs stay when the rest is closed */
  pinned?: boolean
  group?: number | null
}
export interface TabGroup { id: number, name: string, color: string, folded?: boolean }
type Entry = Pick<EntityTab, 'type' | 'id' | 'name'>

/** Most tabs kept open; opening one more drops the oldest that is neither pinned nor in a group. */
const MAX_TABS = 40
export const GROUP_COLORS = ['#4f8fe0', '#3fa777', '#d19a2a', '#d9534f', '#9575cd', '#2fa8b5', '#d563a0', '#8a94a0']
/** Stays on "close all" */
export const isSafe = (t: EntityTab) => !!t.pinned || !!t.group
const STORAGE_PREFIX = 'dmhero.entityTabs.'
/** The pinned DM Screen tab (rules reference) always sits first in the strip */
export const REFERENCE_KEY = 'reference'
/** The tab a page can put next to the entries ("Show all", a calendar day …) */
export const PAGE_KEY = 'page'
/** The tab for a spell, ability or condition: one, and the next click takes its place */
export const RULE_KEY = 'rule'
export interface PageTab { title: string, icon: string, color?: string, /** Whose page it is: another one may take its place */ own?: symbol }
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

interface Saved { tabs: EntityTab[], groups?: TabGroup[], activeKey: string | null, open: boolean, wide: boolean }

export const useEntityTabsStore = defineStore('entityTabs', {
  state: () => ({
    tabs: [] as EntityTab[],
    groups: [] as TabGroup[],
    /** What the click-through tab showed before, for its back button */
    past: [] as Entry[],
    /** An editor is open on the active tab: it must not be swapped out */
    editing: false,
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
    /** The one tab that plain clicks use again */
    loose: state => state.tabs.find(t => !t.kept && !isSafe(t)) ?? null,
    pinnedTabs: state => state.tabs.filter(t => t.pinned),
    inGroup: state => (id: number) => state.tabs.filter(t => !t.pinned && t.group === id),
    freeTabs: state => state.tabs.filter(t => !isSafe(t)),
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
      this.groups = []
      this.past = []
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
        this.groups = (Array.isArray(saved.groups) ? saved.groups : []).filter(g => Number.isFinite(g?.id) && typeof g.name === 'string')
        for (const t of this.tabs) if (t.group && !this.groups.some(g => g.id === t.group)) t.group = null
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
        const data: Saved = { tabs: this.tabs, groups: this.groups, activeKey: this.activeKey === PAGE_KEY || this.activeKey === RULE_KEY ? null : this.activeKey, open: this.panelOpen, wide: this.wide }
        localStorage.setItem(STORAGE_PREFIX + this.campaignId, JSON.stringify(data))
      }
      catch {
        // storage blocked — tabs still work for this visit
      }
    },

    /**
     * Show an entry in the panel. A plain click uses the same tab again; `fresh` gives it a tab of its own
     * (in the background when the panel is already showing something).
     */
    open(type: EntityPreviewType, id: number, name?: string, fresh = false) {
      const key = entityTabKey({ type, id })
      const existing = this.tabs.find(t => entityTabKey(t) === key)
      const own = fresh || this.editing
      if (existing) {
        if (name) existing.name = name
        if (fresh) existing.kept = true
      }
      else {
        const tab: EntityTab = { type, id, name: name ?? '' }
        const loose = own ? null : this.loose
        if (loose) {
          this.past.push({ type: loose.type, id: loose.id, name: loose.name })
          this.past.splice(0, this.past.length - 30)
          this.tabs.splice(this.tabs.indexOf(loose), 1, tab)
        }
        else {
          if (own) tab.kept = true
          else this.past = []
          this.tabs.push(tab)
        }
        while (this.tabs.length > MAX_TABS) {
          const dropAt = this.tabs.findIndex(t => entityTabKey(t) !== key && !isSafe(t))
          if (dropAt < 0) break
          this.tabs.splice(dropAt, 1)
        }
      }
      if (!own || !this.panelOpen || !this.activeKey) this.show(key)
      this.panelOpen = true
      this.save()
    },
    /** To the front, unfolding its group */
    show(key: string) {
      this.activeKey = key
      const group = this.groups.find(g => g.id === this.tabs.find(t => entityTabKey(t) === key)?.group)
      if (group) group.folded = false
    },
    /** The click-through tab goes back to what it showed before */
    back() {
      const loose = this.loose
      const to = this.past.pop()
      if (!loose || !to) return
      const key = entityTabKey(to)
      if (this.tabs.some(t => entityTabKey(t) === key)) this.tabs.splice(this.tabs.indexOf(loose), 1)
      else this.tabs.splice(this.tabs.indexOf(loose), 1, { ...to })
      this.show(key)
      this.save()
    },

    /** Change how a tab is held: kept, pinned, in a group */
    hold(key: string, patch: Partial<Pick<EntityTab, 'kept' | 'pinned' | 'group'>>) {
      const tab = this.tabs.find(t => entityTabKey(t) === key)
      if (!tab) return
      if (tab === this.loose) this.past = []
      Object.assign(tab, { kept: true }, patch)
      this.save()
    },
    /** Drag: put a tab before another one, or at the end of a group (`group` null = with the free ones) */
    move(key: string, to: { before?: string, group?: number | null, pinned?: boolean }) {
      const tab = this.tabs.find(t => entityTabKey(t) === key)
      const before = to.before ? this.tabs.find(t => entityTabKey(t) === to.before) : null
      if (!tab || tab === before) return
      this.hold(key, before ? { pinned: !!before.pinned, group: before.group ?? null } : { pinned: !!to.pinned, group: to.group ?? null })
      this.tabs.splice(this.tabs.indexOf(tab), 1)
      this.tabs.splice(before ? this.tabs.indexOf(before) : this.tabs.length, 0, tab)
      this.save()
    },
    addGroup(name: string, key?: string): number {
      const id = Math.max(0, ...this.groups.map(g => g.id)) + 1
      this.groups.push({ id, name, color: GROUP_COLORS.find(c => !this.groups.some(g => g.color === c)) ?? GROUP_COLORS[id % GROUP_COLORS.length]! })
      if (key) this.hold(key, { group: id, pinned: false })
      this.save()
      return id
    },
    changeGroup(id: number, patch: Partial<Omit<TabGroup, 'id'>>) {
      const group = this.groups.find(g => g.id === id)
      if (group) Object.assign(group, patch)
      this.save()
    },
    /** The group goes, its tabs stay open unless `close` */
    removeGroup(id: number, close = false) {
      this.groups = this.groups.filter(g => g.id !== id)
      if (close) this.dropTabs(t => t.group === id && !t.pinned)
      for (const t of this.tabs) if (t.group === id) t.group = null
      this.save()
    },
    dropTabs(gone: (t: EntityTab) => boolean) {
      this.tabs = this.tabs.filter(t => !gone(t))
      if (this.activeKey && this.activeKey.includes(':') && !this.activeTab) this.activeKey = this.tabs[0] ? entityTabKey(this.tabs[0]) : null
      if (!this.activeKey) this.panelOpen = false
      if (!this.loose) this.past = []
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
      this.show(key)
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
      if (!this.loose) this.past = []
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

    /** Pinned and grouped tabs stay */
    closeAll() {
      this.page = null
      this.rule = null
      this.dropTabs(t => !isSafe(t))
      if (this.activeKey !== REFERENCE_KEY && !this.activeTab) this.activeKey = this.tabs[0] ? entityTabKey(this.tabs[0]) : null
      if (!this.activeKey) this.panelOpen = false
      this.save()
    },
    closeOthers(key: string) {
      this.dropTabs(t => entityTabKey(t) !== key && !isSafe(t))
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
