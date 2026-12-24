import { defineStore } from 'pinia'
import type { Companion } from '~~/types/companion'
import type { CombatResources } from '~~/types/encounter'
import { hpAfter, type HpInput, type PartyStatusEntry, type PartyStatusPatch } from '~~/types/party-status'
import type { TimeOfDay } from '~~/types/time-of-day'

/** Where and when the party is; the stream's "Where & when" card shows the same */
export interface NowInfo {
  place: { id: number, name: string, parent: string | null } | null
  date: { day: number, month: string, year: number, weekday: string | null, era: string | null } | null
  time: TimeOfDay | null
  weather: { type: string, temperature: number | null } | null
}

/**
 * The party right now: one HP number per champion, their conditions, slots and
 * uses, plus time and weather. Every screen that shows these reads them here.
 */
export const usePartyStore = defineStore('party', {
  state: () => ({
    campaignId: null as number | null,
    party: [] as PartyStatusEntry[],
    now: null as NowInfo | null,
    /** Changes on their way: a slow poll must not put the old number back */
    saving: 0,
    /** Goes up with every change, so an older reply is dropped */
    version: 0,
  }),

  getters: {
    byId: state => (id: number) => state.party.find(p => p.id === id),
  },

  actions: {
    async load(campaignId: number | null) {
      if (this.campaignId !== campaignId) {
        this.campaignId = campaignId
        this.party = []
        this.now = null
      }
      if (!campaignId) return
      const version = this.version
      const [party, now] = await Promise.all([
        $fetch<PartyStatusEntry[]>('/api/players/status', { query: { campaignId } }).catch(() => null),
        $fetch<NowInfo>('/api/now', { query: { campaignId } }).catch(() => null),
      ])
      if (this.campaignId !== campaignId || this.saving || this.version !== version) return
      if (party) this.party = party
      if (now) this.now = now
    },

    /** Shown right away, then saved; false = it didn't save and the old value is back */
    async change(id: number, patch: Omit<PartyStatusPatch, 'resources'> & { resources?: CombatResources | null }): Promise<boolean> {
      const pc = this.byId(id)
      if (pc) Object.assign(pc, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined && v !== null)))
      this.saving++
      this.version++
      let ok = true
      try {
        await $fetch('/api/players/status', { method: 'PATCH', body: { entityId: id, ...patch } })
      }
      catch {
        ok = false
      }
      finally {
        this.saving--
      }
      if (!this.saving) await this.load(this.campaignId)
      const encounters = useEncounterStore()
      // Read again: the fight may have started since the bar last looked
      const fight = this.byId(id)?.fight
      if (fight && encounters.activeEncounter?.id === fight.encounter_id) await encounters.refreshParticipants()
      return ok
    },

    /** "-6", "+4", "36" or "full" */
    async typeHp(id: number, input: HpInput): Promise<boolean> {
      const pc = this.byId(id)
      const next = pc && hpAfter(pc, input)
      return next ? await this.change(id, next) : false
    },

    toggleCondition(id: number, key: string) {
      const pc = this.byId(id)
      if (!pc) return Promise.resolve(false)
      return this.change(id, { conditions: pc.conditions.includes(key) ? pc.conditions.filter(k => k !== key) : [...pc.conditions, key] })
    },

    /** Full HP, no temp HP, every slot and use back. Conditions stay: a rest doesn't cure everything */
    longRest(id: number) {
      const pc = this.byId(id)
      if (!pc) return Promise.resolve(false)
      const fresh = (list: CombatResources['slots']) => Object.fromEntries(Object.entries(list).map(([k, v]) => [k, { ...v, used: 0 }]))
      return this.change(id, {
        ...(pc.max_hp ? { current_hp: pc.max_hp, temp_hp: 0 } : {}),
        resources: { slots: fresh(pc.resources.slots), uses: fresh(pc.resources.uses) },
      })
    },

    /** Add, change or remove a companion: path '' or '/12'. False = it didn't save */
    async changeCompanion(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: Record<string, unknown>): Promise<Companion | false> {
      this.saving++
      this.version++
      const saved = await $fetch<Companion>(`/api/companions${path}` as string, { method, body }).catch(() => false as const)
      this.saving--
      if (!this.saving) await this.load(this.campaignId)
      return saved
    },

    async changeNow(patch: { time?: TimeOfDay | null, weather?: { type: string, temperature?: number | null }, days?: number, place?: number | null }): Promise<boolean> {
      if (!this.campaignId) return false
      this.saving++
      this.version++
      try {
        this.now = await $fetch<NowInfo>('/api/now', { method: 'PATCH', body: { campaignId: this.campaignId, ...patch } })
        return true
      }
      catch {
        return false
      }
      finally {
        this.saving--
      }
    },
  },
})
