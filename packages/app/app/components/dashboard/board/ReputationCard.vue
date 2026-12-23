<template>
  <div class="d-flex flex-column h-100">
    <FitList v-if="!card.full && tracks.length" v-slot="{ item: t }" :items="tracks" :row="32" :key-of="keyOf">
      <RepRow :track="t" />
    </FitList>
    <!-- Everyone: people, factions, places, each A to Z -->
    <template v-else>
      <section v-for="g in groups" :key="g.type" class="mb-4">
        <h4 class="group-head" :style="{ color: tone(ENTITY_COLORS[g.kind]) }">
          <v-icon size="16">{{ ICONS[g.type] }}</v-icon>{{ $t(`reputation.sections.${g.section}`) }}<span class="group-head__n">{{ g.tracks.length }}</span>
        </h4>
        <RepRow v-for="t in g.tracks" :key="keyOf(t)" :track="t" />
      </section>
      <div v-if="!groups.length" class="text-body-medium text-medium-emphasis">
        {{ card.q ? $t('dashboardBoards.cards.reputation.noMatch') : $t('dashboardBoards.cards.reputation.empty') }}
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'
import RepRow from './RepRow.vue'
import { ENTITY_COLORS } from '~/utils/entityColors'
import type { RepTrack } from '~~/types/reputation'

/** How they feel about the party, one line each. Whoever is in the next session comes first. */
const rep = useReputationStore()
const plan = useSessionPlan()
const card = useBoardCard()
const tone = useThemeTone()
card.searchable = true
const ICONS: Record<string, string> = { NPC: 'mdi-account', Faction: 'mdi-shield-account', Location: 'mdi-map-marker' }
const TYPES = [
  { type: 'NPC', kind: 'npc', section: 'people' },
  { type: 'Faction', kind: 'faction', section: 'factions' },
  { type: 'Location', kind: 'location', section: 'places' },
] as const
const keyOf = (t: RepTrack) => `${t.subject_id}-${t.player_id}-${t.kind}`

const sorted = computed(() => {
  const needle = card.q.toLowerCase().trim()
  return rep.tracks
    .filter(t => !needle || t.subject_name.toLowerCase().includes(needle) || (t.player_name ?? '').toLowerCase().includes(needle))
    // Same subject: the party-wide bar first, then each player's
    .sort((a, b) => a.subject_name.localeCompare(b.subject_name) || (a.player_id ? 1 : 0) - (b.player_id ? 1 : 0) || (a.player_name ?? '').localeCompare(b.player_name ?? ''))
})
const tracks = computed(() => {
  const soon = new Set(plan.linked.value.map(e => e.id))
  return [...sorted.value.filter(t => soon.has(t.subject_id)), ...sorted.value.filter(t => !soon.has(t.subject_id))]
})
const groups = computed(() => TYPES.map(g => ({ ...g, tracks: sorted.value.filter(t => t.subject_type === g.type) })).filter(g => g.tracks.length))
</script>

<style scoped>
.group-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 0.8125rem;
}
.group-head__n {
  opacity: 0.6;
  font-weight: 500;
}
</style>
