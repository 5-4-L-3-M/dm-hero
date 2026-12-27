<template>
  <div class="d-flex flex-column h-100">
    <div v-if="card.full" class="legend"><i />{{ $t('dashboardBoards.cards.sessionNpcs.met') }}</div>
    <FaceGrid v-if="faces.length" :faces="faces" pickable :add-label="needle ? undefined : $t('common.add')" @open="f => tabs.open('npc', f.id, f.name)" @pick="f => cast.setPerson(f.id, !f.on)" @add="card.search()" />
    <div v-else-if="needle" class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.sessionNpcs.noMatch') }}</div>
    <div v-else class="text-body-medium text-medium-emphasis">
      {{ $t('dashboardBoards.cards.sessionNpcs.empty') }}
      <v-btn variant="tonal" size="small" color="primary" prepend-icon="mdi-plus" class="mr-1" @click="card.search()">{{ $t('common.add') }}</v-btn>
      <v-btn variant="text" size="small" color="primary" to="/story">{{ $t('dashboardBoards.toStory') }}</v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import FaceGrid from './FaceGrid.vue'

/**
 * The faces of the next session: whoever is in its scenes. × takes someone off, + (or the search, which looks
 * through every NPC) puts someone on. Green ring = has met the party.
 */
const cast = useTonightCast()
const rep = useReputationStore()
const tabs = useEntityTabsStore()
const story = useStoryBoardStore()
const card = useBoardCard()
card.searchable = true
const needle = computed(() => card.q.toLowerCase().trim())
const faces = computed(() => {
  const people = needle.value
    ? story.entities.filter(e => e.type === 'NPC' && e.name.toLowerCase().includes(needle.value)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 40)
    : cast.people.value
  const on = new Set(cast.people.value.map(p => p.id))
  return people.map(n => ({ id: n.id, type: 'npc', name: n.name, image: story.entityById(n.id)?.image_url ?? null, ring: rep.isMet(n.id), on: on.has(n.id) }))
})
</script>

<style scoped>
.legend {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 4px 10px;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.65);
}
.legend i {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-success));
}
</style>
