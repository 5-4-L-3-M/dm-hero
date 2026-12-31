import { defineStore } from 'pinia'
import type { Companion } from '~~/types/companion'
import type { CombatResources } from '~~/types/encounter'
import { hpAfter, type HpInput, type PartyStatusEntry, type PartyStatusPatch } from '~~/types/party-status'
import { beforeRest, longRestPatch, sameAsRest, type RestPatch } from '~~/types/party-rest'
import type { TimeOfDay } from '~~/types/time-of-day'

/** Where and when the party is; the stream's "Where & when" card shows the same */
export interface NowInfo {
  place: { id: number, name: string, parent: string | null } | null
  date: { day: number, month: string, year: number, weekday: string | null, era: string | null } | null
  season: { name: string, plain: string | null, icon: string, color: string } | null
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
    /** The party's last rest: what it changed, and what was there before */
    lastRest: [] as Array<{ id: number, after: RestPatch, before: RestPatch }>,
  }),

  getters: {
    byId: state => (id: number) => state.party.find(p => p.id === id),
    /** Gone once anyone's numbers moved on: undoing would wipe out what happened since */
    canUndoRest: state => state.lastRest.length > 0 && state.lastRest.every((r) => {
      const pc = state.party.find(p => p.id === r.id)
      return !!pc && sameAsRest(pc, r.after)
    }),
  },

  actions: {
    async load(campaignId: number | null) {
      if (this.campaignId !== campaignId) {
        this.campaignId = campaignId
        this.party = []
        this.lastRest = []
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
      if (!next) return false
      // More than they had: a form that ends on this hit passes the rest on
      const over = input.kind === 'change' ? Math.max(0, -input.by - pc.temp_hp - (pc.current_hp ?? pc.max_hp ?? 0)) : 0
      return await this.change(id, over ? { ...next, over } : next)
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
      return this.change(id, longRestPatch(pc))
    },

    /** Everyone at once; false = not everyone was saved */
    async restParty(list: Array<{ id: number, patch: RestPatch }>): Promise<boolean> {
      const rest = list.flatMap(({ id, patch }) => {
        const pc = this.byId(id)
        return pc ? [{ id, after: patch, before: beforeRest(pc, patch) }] : []
      })
      const saved = await Promise.all(rest.map(r => this.change(r.id, r.after)))
      this.lastRest = rest.filter((_, i) => saved[i])
      return saved.every(Boolean)
    },

    async undoRest(): Promise<boolean> {
      const rest = this.lastRest
      const saved = await Promise.all(rest.map(r => this.change(r.id, r.before)))
      this.lastRest = rest.filter((_, i) => !saved[i])
      return saved.every(Boolean)
    },

    /** Into a form, or back to themselves (null) */
    turn: (id: number, form: number | null): Promise<boolean> => usePartyStore().changeForm('/turn', 'POST', { player_id: id, form_id: form }),
    /** Add, change or remove a form, or turn into one; false = it didn't save */
    async changeForm(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: Record<string, unknown>): Promise<boolean> {
      this.saving++
      this.version++
      const ok = await $fetch(`/api/player-forms${path}` as string, { method, body }).then(() => true, () => false)
      this.saving--
      if (!this.saving) await this.load(this.campaignId)
      await useEncounterStore().refreshParticipants()
      return ok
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
