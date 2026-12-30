import { defineStore } from 'pinia'
import type { CombatLogEntry, Encounter, EncounterEffect, EncounterParticipant, EncounterStatus, EncounterWithParticipants } from '~~/types/encounter'

/** Only real log lines (an older reply could hand back the log as text) */
function cleanLog(log: unknown): CombatLogEntry[] {
  return Array.isArray(log) ? log.filter((x): x is CombatLogEntry => !!x && typeof x === 'object' && 'text' in x) : []
}

/** Takes a turn: not on the bench, not dead, not out of the fight, not stable at 0 */
export function takesTurn(p: EncounterParticipant): boolean {
  if (p.in_reserve) return false
  return !['dead', 'absent', 'stable'].includes(p.combat_status ?? 'active')
}

/** Initiative order: highest first, no initiative yet after that, World Turn always last, bench at the very end */
export function initiativeSort(a: EncounterParticipant, b: EncounterParticipant): number {
  const rank = (p: EncounterParticipant) => (p.in_reserve ? 3 : p.kind === 'world' ? 2 : p.initiative == null ? 1 : 0)
  const r = rank(a) - rank(b)
  if (r !== 0) return r
  const ia = a.initiative ?? -Infinity
  const ib = b.initiative ?? -Infinity
  if (ib !== ia) return ib - ia
  // Lair actions lose initiative ties
  if (a.kind === 'lair' && b.kind !== 'lair') return 1
  if (b.kind === 'lair' && a.kind !== 'lair') return -1
  return a.sort_order - b.sort_order
}

export const useEncounterStore = defineStore('encounter', {
  state: () => ({
    encounters: [] as Encounter[],
    loading: false,
    loaded: false,

    // Active encounter (inline detail)
    activeEncounter: null as EncounterWithParticipants | null,
    activeLoading: false,
  }),

  getters: {
    isEncounterOpen: state => !!state.activeEncounter,
    participants: state => state.activeEncounter?.participants ?? [],
    currentTurnParticipant(): EncounterParticipant | null {
      if (!this.activeEncounter) return null
      const idx = this.activeEncounter.current_turn_index
      return this.activeEncounter.participants[idx] ?? null
    },
  },

  actions: {
    async fetchEncounters(campaignId: number | string, force = false) {
      if (this.loading) return
      if (this.loaded && !force) return

      this.loading = true
      try {
        const data = await $fetch<Encounter[]>('/api/encounters', {
          query: { campaignId },
        })
        this.encounters = data
        this.loaded = true
      }
      catch (error) {
        console.error('Failed to fetch encounters:', error)
        this.encounters = []
      }
      finally {
        this.loading = false
      }
    },

    async createEncounter(campaignId: number | string, name: string): Promise<Encounter | null> {
      try {
        const encounter = await $fetch<Encounter>('/api/encounters', {
          method: 'POST',
          body: { campaignId, name },
        })
        this.encounters.unshift(encounter)
        return encounter
      }
      catch (error) {
        console.error('Failed to create encounter:', error)
        return null
      }
    },

    async deleteEncounter(id: number): Promise<boolean> {
      try {
        await $fetch(`/api/encounters/${id}`, {
          method: 'DELETE',
        })
        this.encounters = this.encounters.filter(e => e.id !== id)
        return true
      }
      catch (error) {
        console.error('Failed to delete encounter:', error)
        return false
      }
    },

    async openEncounter(id: number) {
      this.activeLoading = true
      try {
        const data = await $fetch<EncounterWithParticipants>(`/api/encounters/${id}`)
        this.activeEncounter = data
      }
      catch (error) {
        console.error('Failed to open encounter:', error)
        this.activeEncounter = null
      }
      finally {
        this.activeLoading = false
      }
    },

    async closeEncounter() {
      const campaignId = this.activeEncounter?.campaign_id
      this.activeEncounter = null
      // Refresh list to update participant counts
      if (campaignId) {
        await this.fetchEncounters(campaignId, true)
      }
    },

    async addParticipants(encounterId: number, entityIds: number[]): Promise<boolean> {
      try {
        const data = await $fetch<EncounterWithParticipants>(`/api/encounters/${encounterId}/participants`, {
          method: 'POST',
          body: { entityIds },
        })
        this.activeEncounter = data
        return true
      }
      catch (error) {
        console.error('Failed to add participants:', error)
        return false
      }
    },

    async addParticipantsWithHp(
      encounterId: number,
      participants: { entityId: number, currentHp: number, maxHp: number, initiative?: number | null, inReserve?: boolean }[],
    ): Promise<boolean> {
      try {
        const data = await $fetch<EncounterWithParticipants>(`/api/encounters/${encounterId}/participants`, {
          method: 'POST',
          body: { participants },
        })
        this.activeEncounter = data
        return true
      }
      catch (error) {
        console.error('Failed to add participants:', error)
        return false
      }
    },

    /** Library monsters: [{ monsterId, count, rollHp }] — each gets its own HP and rolled initiative */
    async addMonsters(encounterId: number, monsters: Array<{ monsterId: number, count: number, rollHp: boolean, inReserve?: boolean }>): Promise<boolean> {
      try {
        this.activeEncounter = await $fetch<EncounterWithParticipants>(`/api/encounters/${encounterId}/participants`, { method: 'POST', body: { monsters } })
        return true
      }
      catch (error) {
        console.error('Failed to add monsters:', error)
        return false
      }
    },

    async removeParticipant(encounterId: number, participantId: number): Promise<boolean> {
      try {
        await $fetch(`/api/encounters/${encounterId}/participants/${participantId}`, {
          method: 'DELETE',
        })
        if (this.activeEncounter) {
          const oldIndex = this.activeEncounter.participants.findIndex(p => p.id === participantId)
          this.activeEncounter.participants = this.activeEncounter.participants.filter(
            p => p.id !== participantId,
          )
          const count = this.activeEncounter.participants.length
          if (count === 0) {
            // No participants left
            this.activeEncounter.current_turn_index = 0
          }
          else if (oldIndex < this.activeEncounter.current_turn_index) {
            // Removed someone before current turn — shift index back
            const newIndex = this.activeEncounter.current_turn_index - 1
            this.activeEncounter.current_turn_index = newIndex
            await this.updateEncounterStatus(this.activeEncounter.status as EncounterStatus, {
              current_turn_index: newIndex,
            })
          }
          else if (oldIndex === this.activeEncounter.current_turn_index) {
            // Removed the active participant — clamp to valid range (next in line)
            const newIndex = Math.min(this.activeEncounter.current_turn_index, count - 1)
            this.activeEncounter.current_turn_index = newIndex
            await this.updateEncounterStatus(this.activeEncounter.status as EncounterStatus, {
              current_turn_index: newIndex,
            })
          }
        }
        return true
      }
      catch (error) {
        console.error('Failed to remove participant:', error)
        return false
      }
    },

    async updateParticipant(
      encounterId: number,
      participantId: number,
      updates: Partial<Pick<EncounterParticipant, 'initiative' | 'current_hp' | 'max_hp' | 'temp_hp' | 'is_ko' | 'notes' | 'sort_order' | 'display_name' | 'in_reserve' | 'combat_status' | 'death_saves' | 'boss' | 'concentration' | 'turn_state' | 'resources' | 'side' | 'over' | 'form'>>,
    ): Promise<boolean> {
      try {
        const updated = await $fetch<EncounterParticipant>(
          `/api/encounters/${encounterId}/participants/${participantId}`,
          { method: 'PATCH', body: updates },
        )
        if (this.activeEncounter) {
          const idx = this.activeEncounter.participants.findIndex(p => p.id === participantId)
          if (idx !== -1) {
            this.activeEncounter.participants[idx] = updated
          }
        }
        return true
      }
      catch (error) {
        console.error('Failed to update participant:', error)
        return false
      }
    },

    /** Take over what was changed elsewhere (party bar, Claude) without moving anyone or touching the turn */
    async refreshParticipants() {
      const id = this.activeEncounter?.id
      if (!id) return
      const fresh = await $fetch<EncounterWithParticipants>(`/api/encounters/${id}`).catch(() => null)
      if (!fresh || this.activeEncounter?.id !== id) return
      for (const p of this.activeEncounter.participants) {
        const f = fresh.participants.find(x => x.id === p.id)
        if (f) Object.assign(p, f)
      }
    },

    async updateEncounterStatus(
      status: EncounterStatus,
      extraFields?: Partial<Pick<Encounter, 'round' | 'current_turn_index' | 'finished_at'>>,
    ): Promise<boolean> {
      if (!this.activeEncounter) return false
      try {
        const updated = await $fetch<Encounter>(
          `/api/encounters/${this.activeEncounter.id}`,
          { method: 'PATCH', body: { status, ...extraFields } },
        )
        const starting = status === 'active' && this.activeEncounter.status !== 'active'
        // Merge into active encounter
        Object.assign(this.activeEncounter, updated)
        // The PCs walk in with their current HP and conditions: show those
        if (starting) await this.refreshParticipants()
        // Update in list
        const idx = this.encounters.findIndex(e => e.id === updated.id)
        if (idx !== -1) {
          this.encounters[idx] = { ...this.encounters[idx], ...updated }
        }
        return true
      }
      catch (error) {
        console.error('Failed to update encounter status:', error)
        return false
      }
    },

    async sortByInitiative(): Promise<boolean> {
      if (!this.activeEncounter) return false
      // Remember who currently has the turn
      const currentParticipantId = this.activeEncounter.participants[this.activeEncounter.current_turn_index]?.id
      // Sort descending by initiative (highest first)
      const sorted = [...this.activeEncounter.participants].sort(initiativeSort)
      // Persist sort_order
      const encId = this.activeEncounter.id
      try {
        for (let i = 0; i < sorted.length; i++) {
          const p = sorted[i]!
          if (p.sort_order === i) continue
          p.sort_order = i
          await $fetch(
            `/api/encounters/${encId}/participants/${p.id}`,
            { method: 'PATCH', body: { sort_order: i } },
          )
        }
        if (this.activeEncounter) {
          this.activeEncounter.participants = sorted
          // Adjust turn index so the same participant stays active
          if (currentParticipantId != null) {
            const newIndex = sorted.findIndex(p => p.id === currentParticipantId)
            if (newIndex !== -1 && newIndex !== this.activeEncounter.current_turn_index) {
              this.activeEncounter.current_turn_index = newIndex
              await this.updateEncounterStatus(this.activeEncounter.status as EncounterStatus, {
                current_turn_index: newIndex,
              })
            }
          }
        }
        return true
      }
      catch (error) {
        console.error('Failed to sort by initiative:', error)
        return false
      }
    },

    async advanceTurn(): Promise<{ ok: boolean, expiredEffects: string[] }> {
      if (!this.activeEncounter) return { ok: false, expiredEffects: [] }
      const list = this.activeEncounter.participants
      if (!list.some(takesTurn)) return { ok: false, expiredEffects: [] }

      let round = this.activeEncounter.round
      let i = this.activeEncounter.current_turn_index
      // Next one who takes a turn; past the end = new round (re-sorted first)
      for (let step = 0; step < list.length * 2; step++) {
        i++
        if (i >= this.activeEncounter.participants.length) {
          await this.sortByInitiative()
          i = 0
          round++
        }
        const p = this.activeEncounter.participants[i]
        if (p && takesTurn(p)) break
      }

      const ok = await this.updateEncounterStatus(this.activeEncounter.status as EncounterStatus, {
        current_turn_index: i,
        round,
      })
      let expiredEffects: string[] = []
      if (ok) {
        expiredEffects = await this.tickEffects()
        await this.startOfTurn()
      }
      return { ok, expiredEffects }
    },

    /** Start of a creature's turn: its action, bonus action, reaction, movement and legendary actions come back */
    async startOfTurn() {
      const p = this.currentTurnParticipant
      if (!this.activeEncounter || !p) return
      const updates: Partial<EncounterParticipant> = {}
      if (p.turn_state) updates.turn_state = null
      if (p.boss?.actions_used) updates.boss = { ...p.boss, actions_used: 0 }
      if (Object.keys(updates).length) await this.updateParticipant(this.activeEncounter.id, p.id, updates)
    },

    /** Adds a line to the running log (saved in the background). Returns its id for undo. */
    addLog(entry: { actor: string, text: string, kind: string }): string | null {
      if (!this.activeEncounter) return null
      this.activeEncounter.combat_log = cleanLog(this.activeEncounter.combat_log)
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
      const log = [...(this.activeEncounter.combat_log ?? []), { id, round: this.activeEncounter.round, ...entry }]
      this.activeEncounter.combat_log = log
      $fetch(`/api/encounters/${this.activeEncounter.id}`, { method: 'PATCH', body: { combat_log: log } }).catch(e => console.error('Failed to save log:', e))
      return id
    },

    removeLog(id: string) {
      if (!this.activeEncounter) return
      const log = cleanLog(this.activeEncounter.combat_log).filter(e => e.id !== id)
      this.activeEncounter.combat_log = log
      $fetch(`/api/encounters/${this.activeEncounter.id}`, { method: 'PATCH', body: { combat_log: log } }).catch(e => console.error('Failed to save log:', e))
    },

    async setGuided(on: boolean): Promise<boolean> {
      if (!this.activeEncounter) return false
      try {
        await $fetch(`/api/encounters/${this.activeEncounter.id}`, { method: 'PATCH', body: { guided: on } })
        this.activeEncounter.guided = on ? 1 : 0
        return true
      }
      catch (error) {
        console.error('Failed to set guided mode:', error)
        return false
      }
    },

    /** Test run: a throwaway copy of this encounter, opened in its place */
    async startDemo(): Promise<boolean> {
      if (!this.activeEncounter) return false
      try {
        const { id } = await $fetch<{ id: number }>('/api/combat/demo', { method: 'POST', body: { encounterId: this.activeEncounter.id } })
        const originalId = this.activeEncounter.id
        await this.openEncounter(id)
        if (this.activeEncounter) (this.activeEncounter as EncounterWithParticipants & { demoOf?: number }).demoOf = originalId
        return true
      }
      catch (error) {
        console.error('Failed to start test run:', error)
        return false
      }
    },

    /** Ends a test run: deletes the copy and goes back to the real encounter */
    async endDemo(): Promise<void> {
      const enc = this.activeEncounter as (EncounterWithParticipants & { demoOf?: number }) | null
      if (!enc?.demoOf) return
      const back = enc.demoOf
      await $fetch(`/api/encounters/${enc.id}`, { method: 'DELETE' }).catch(() => null)
      await this.openEncounter(back)
    },

    async prevTurn(): Promise<boolean> {
      if (!this.activeEncounter) return false
      const list = this.activeEncounter.participants
      if (!list.some(takesTurn)) return false

      let round = this.activeEncounter.round
      let i = this.activeEncounter.current_turn_index
      for (let step = 0; step < list.length * 2; step++) {
        i--
        if (i < 0) {
          i = list.length - 1
          round = Math.max(1, round - 1)
        }
        const p = list[i]
        if (p && takesTurn(p)) break
      }

      return this.updateEncounterStatus(this.activeEncounter.status as EncounterStatus, {
        current_turn_index: i,
        round,
      })
    },

    /** Adds the World Turn (and Lair Actions) if they aren't there yet */
    async addSpecialTurn(encounterId: number, special: 'world' | 'lair', name?: string): Promise<boolean> {
      try {
        this.activeEncounter = await $fetch<EncounterWithParticipants>(`/api/encounters/${encounterId}/participants`, {
          method: 'POST',
          body: { participants: [{ special, name }] },
        })
        return true
      }
      catch (error) {
        console.error('Failed to add special turn:', error)
        return false
      }
    },

    /** Everyone in order, first turn up. The World Turn goes in by itself and stays last. */
    async startCombat(): Promise<boolean> {
      const enc = this.activeEncounter
      if (!enc) return false
      if (!enc.participants.some(p => p.kind === 'world')) await this.addSpecialTurn(enc.id, 'world')
      await this.sortByInitiative()
      const first = Math.max(0, this.participants.findIndex(takesTurn))
      return this.updateEncounterStatus('active', { round: 1, current_turn_index: first })
    },

    async saveNotepad(text: string): Promise<boolean> {
      if (!this.activeEncounter) return false
      try {
        await $fetch(`/api/encounters/${this.activeEncounter.id}`, { method: 'PATCH', body: { notepad: text } })
        this.activeEncounter.notepad = text
        return true
      }
      catch (error) {
        console.error('Failed to save notepad:', error)
        return false
      }
    },

    /** Bench → fight (with initiative if known), or back to the bench */
    async setReserve(participantId: number, inReserve: boolean, initiative?: number | null): Promise<boolean> {
      if (!this.activeEncounter) return false
      const encId = this.activeEncounter.id
      const updates: Partial<EncounterParticipant> = { in_reserve: inReserve }
      if (initiative !== undefined) updates.initiative = initiative
      const ok = await this.updateParticipant(encId, participantId, updates)
      if (ok) await this.sortByInitiative()
      return ok
    },

    async updateEffect(encounterId: number, participantId: number, effectId: number, updates: Partial<EncounterEffect>): Promise<boolean> {
      try {
        const updated = await $fetch<EncounterEffect>(`/api/encounters/${encounterId}/participants/${participantId}/effects/${effectId}`, { method: 'PATCH', body: updates })
        const p = this.activeEncounter?.participants.find(x => x.id === participantId)
        if (p?.effects) {
          const i = p.effects.findIndex(e => e.id === effectId)
          if (i !== -1) p.effects[i] = updated
        }
        return true
      }
      catch (error) {
        console.error('Failed to update effect:', error)
        return false
      }
    },

    /**
     * Start or stop concentrating. Stopping ends every effect it was keeping up
     * (on anyone). Returns the names of the effects that ended.
     */
    async setConcentration(participantId: number, spell: string | null): Promise<string[]> {
      if (!this.activeEncounter) return []
      const encId = this.activeEncounter.id
      const ended: string[] = []
      const p = this.activeEncounter.participants.find(x => x.id === participantId)
      if (p?.concentration) {
        for (const other of this.activeEncounter.participants) {
          for (const e of [...(other.effects ?? [])]) {
            if (e.source_participant_id !== participantId) continue
            await this.removeEffect(encId, other.id, e.id)
            ended.push(`${e.name} (${other.display_name})`)
          }
        }
      }
      await this.updateParticipant(encId, participantId, { concentration: spell })
      return ended
    },

    async addEffect(
      encounterId: number,
      participantId: number,
      effect: { name: string, icon?: string | null, duration_type: string, duration_rounds?: number | null, source_participant_id?: number | null, note?: string | null },
    ): Promise<EncounterEffect | null> {
      try {
        const created = await $fetch<EncounterEffect>(
          `/api/encounters/${encounterId}/participants/${participantId}/effects`,
          { method: 'POST', body: effect },
        )
        if (this.activeEncounter) {
          const p = this.activeEncounter.participants.find(p => p.id === participantId)
          if (p) {
            if (!p.effects) p.effects = []
            p.effects.push(created)
          }
        }
        return created
      }
      catch (error) {
        console.error('Failed to add effect:', error)
        return null
      }
    },

    async removeEffect(encounterId: number, participantId: number, effectId: number): Promise<boolean> {
      try {
        await $fetch(
          `/api/encounters/${encounterId}/participants/${participantId}/effects/${effectId}`,
          { method: 'DELETE' },
        )
        if (this.activeEncounter) {
          const p = this.activeEncounter.participants.find(p => p.id === participantId)
          if (p && p.effects) {
            p.effects = p.effects.filter(e => e.id !== effectId)
          }
        }
        return true
      }
      catch (error) {
        console.error('Failed to remove effect:', error)
        return false
      }
    },

    async tickEffects(): Promise<string[]> {
      if (!this.activeEncounter) return []
      const p = this.currentTurnParticipant
      if (!p?.effects?.length) return []
      const encId = this.activeEncounter.id
      const expired: string[] = []

      for (const e of [...p.effects]) {
        if (e.duration_type !== 'rounds' || e.remaining_rounds == null || e.paused) continue
        e.remaining_rounds--
        if (e.remaining_rounds <= 0) {
          // Remove expired effect
          expired.push(e.name)
          await $fetch(`/api/encounters/${encId}/participants/${p.id}/effects/${e.id}`, { method: 'DELETE' })
          p.effects = p.effects!.filter(ef => ef.id !== e.id)
        }
        else {
          // Persist decremented rounds
          await $fetch(`/api/encounters/${encId}/participants/${p.id}/effects/${e.id}`, {
            method: 'PATCH',
            body: { remaining_rounds: e.remaining_rounds },
          })
        }
      }
      return expired
    },

    clearAll() {
      this.encounters = []
      this.loading = false
      this.loaded = false
      this.activeEncounter = null
      this.activeLoading = false
    },
  },
})
