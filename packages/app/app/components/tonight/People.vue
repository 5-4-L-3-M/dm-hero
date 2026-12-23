<template>
  <div>
    <v-text-field v-if="people.length > 8" v-model="search" :placeholder="$t('tonight.people.find')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details clearable class="mb-2" />
    <div v-for="p in shown" :key="p.id" class="tpeople__row">
      <button type="button" class="bare tpeople__head" :aria-expanded="open === p.id" @click="open = open === p.id ? null : p.id">
        <v-avatar size="30" :color="p.image ? undefined : 'surface-variant'">
          <v-img v-if="p.image" :src="`/uploads/${p.image}`" cover />
          <span v-else class="text-body-small font-weight-bold">{{ p.name[0] }}</span>
        </v-avatar>
        <span class="tpeople__name">{{ p.name }}<span v-if="open !== p.id && hint(p.id)" class="tpeople__hint">{{ hint(p.id) }}</span></span>
        <v-icon v-if="cards.notYetOf(p.id).length" size="16" color="error">mdi-hand-back-left</v-icon>
      </button>
      <div v-if="open === p.id" class="tpeople__card">
        <SharedPersonCard :id="p.id" plain />
        <v-btn size="x-small" variant="text" prepend-icon="mdi-open-in-app" class="mt-1" @click="tabs.open('npc', p.id, p.name)">{{ $t('tonight.people.page') }}</v-btn>
      </div>
    </div>
    <div v-if="!people.length" class="text-body-small text-medium-emphasis">{{ $t('tonight.people.empty') }}</div>
    <v-btn size="x-small" variant="text" prepend-icon="mdi-tune-variant" class="mt-1" @click="slots = true">{{ $t('cards.slotsButton') }}</v-btn>
    <SharedCardSlotsDialog v-model="slots" />
  </div>
</template>

<script setup lang="ts">
/** Everyone in tonight's scenes. Click a name for the card. */
const cards = useCardsStore()
const tabs = useEntityTabsStore()
const { people } = useTonightCast()
const search = ref<string | null>('')
const open = ref<number | null>(null)
const slots = ref(false)
const shown = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase()
  return q ? people.value.filter(p => p.name.toLowerCase().includes(q)) : people.value
})
/** How they talk is what's needed first; otherwise the first line there is */
const hint = (id: number) => {
  const lines = cards.cards[id]
  return lines?.talk || cards.slots.map(s => lines?.[s.key]).find(Boolean) || ''
}
</script>

<style scoped>
.tpeople__row + .tpeople__row {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
.tpeople__head {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 5px 4px;
  text-align: left;
  cursor: pointer;
}
.tpeople__head:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.tpeople__name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  line-height: 1.25;
}
.tpeople__hint {
  display: block;
  font-size: 12px;
  font-weight: 400;
  opacity: 0.65;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tpeople__card {
  padding: 2px 4px 8px;
}
</style>
