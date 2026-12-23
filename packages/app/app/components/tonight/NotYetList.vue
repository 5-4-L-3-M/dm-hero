<template>
  <div>
    <div v-for="g in groups" :key="g.id" class="mb-2">
      <SharedEntityLink :id="g.id" :type="g.type" :name="g.name" class="text-body-small font-weight-bold" />
      <SharedNotYet :entity-id="g.id" />
    </div>
    <v-btn v-if="others" size="x-small" variant="text" @click="all = !all">{{ all ? $t('notYet.onlyTonight') : $t('notYet.showAll', { n: others }) }}</v-btn>
    <v-autocomplete
      v-model="who"
      :items="choices"
      item-title="name"
      item-value="id"
      :placeholder="$t('notYet.who')"
      density="compact"
      variant="outlined"
      hide-details
      clearable
      prepend-inner-icon="mdi-plus"
      class="mt-1"
    />
    <SharedNotYet v-if="who" :key="who" :entity-id="who" can-add class="mt-2" />
  </div>
</template>

<script setup lang="ts">
/** Every "not yet" that matters tonight, next to the DM's own don'ts. */
const cards = useCardsStore()
const story = useStoryBoardStore()
const { people, places } = useTonightCast()
const all = ref(false)
const who = ref<number | null>(null)
const tonight = computed(() => new Set([...people.value, ...places.value].map(e => e.id)))
const others = computed(() => cards.notYet.filter(n => !tonight.value.has(n.entity_id)).length)
const groups = computed(() => {
  const out = new Map<number, { id: number, name: string, type: string }>()
  for (const n of cards.notYet) {
    // The one being written shows below
    if ((all.value || tonight.value.has(n.entity_id)) && n.entity_id !== who.value) out.set(n.entity_id, { id: n.entity_id, name: n.entity_name, type: n.entity_type })
  }
  return [...out.values()]
})
/** Tonight's people and places first */
const choices = computed(() => {
  const list = story.entities.filter(e => e.type === 'NPC' || e.type === 'Location' || e.type === 'Faction')
  return [...list.filter(e => tonight.value.has(e.id)), ...list.filter(e => !tonight.value.has(e.id))]
})
</script>
