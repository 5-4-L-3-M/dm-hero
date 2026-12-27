<template>
  <RepBoard v-if="card.full" :focus="Number(card.focus) || null" :search="card" />
  <div v-else class="d-flex flex-column h-100">
    <FitList v-if="list.length" v-slot="{ item: r }" :items="list" :row="46" :key-of="r => r.id">
      <RepRow :row="r" @open="card.showAll(r.id)" />
    </FitList>
    <div v-else class="text-body-medium text-medium-emphasis">
      {{ card.q ? $t('dashboardBoards.cards.reputation.noMatch') : $t('dashboardBoards.cards.reputation.empty') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'
import RepRow from './RepRow.vue'
import RepBoard from '~/components/reputation/RepBoard.vue'

/** How they feel about the party, one line each. Whoever is on the run sheet comes first, then the strongest feelings. */
const rep = useReputationStore()
const cast = useTonightCast()
const card = useBoardCard()
const { rowOf } = useRepBoard()
card.searchable = true
const list = computed(() => {
  const needle = card.q.toLowerCase().trim()
  const soon = new Set([...cast.scenes.value.flatMap(b => b.entities.filter(e => e.type !== 'NPC')), ...cast.people.value].map(e => e.id))
  const seen = new Set<number>()
  return rep.tracks.filter(t => !seen.has(t.subject_id) && seen.add(t.subject_id))
    .filter(t => !needle || t.subject_name.toLowerCase().includes(needle))
    .map(t => rowOf({ id: t.subject_id, name: t.subject_name }, t.subject_type))
    .filter(r => needle || !r.dead)
    .sort((a, b) => Number(soon.has(b.id)) - Number(soon.has(a.id)) || Math.abs(b.points) - Math.abs(a.points) || a.name.localeCompare(b.name))
})
</script>
