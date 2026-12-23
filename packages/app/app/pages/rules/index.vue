<template>
  <v-container fluid>
    <div class="d-flex align-center flex-wrap ga-3 mb-3">
      <h1 class="text-headline-medium font-weight-bold"><v-icon icon="mdi-book-open-page-variant" size="30" class="mr-2" color="primary" />{{ $t('nav.rules') }}</h1>
      <v-text-field v-model="search" :placeholder="tab === 'checks' ? $t('rules.doing') : $t('rules.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details clearable class="rules-search" />
      <v-spacer />
      <v-tabs v-model="tab" color="primary" density="comfortable">
        <v-tab value="checks" prepend-icon="mdi-dice-d20-outline">{{ $t('rules.checks') }}</v-tab>
        <v-tab value="conditions" prepend-icon="mdi-alert-circle-outline">{{ $t('party.conditions') }}</v-tab>
        <v-tab value="rulings" prepend-icon="mdi-gavel">{{ $t('rules.rulings') }}</v-tab>
        <v-tab value="book" prepend-icon="mdi-text-box-multiple-outline">{{ $t('rules.book') }}</v-tab>
      </v-tabs>
    </div>

    <RulesChecks v-if="tab === 'checks'" :search="search ?? ''" />

    <div v-else-if="tab === 'conditions'" class="checks">
      <v-sheet v-for="c in conditions" :key="c.key" border rounded="lg" class="check" :style="{ '--ab': c.color }">
        <div class="d-flex align-center ga-2"><v-icon :color="c.color">{{ c.icon }}</v-icon><span class="check__name">{{ c.name }}</span></div>
        <div class="mt-1">{{ c.rule }}</div>
      </v-sheet>
    </div>

    <RulesRulings v-else-if="tab === 'rulings'" :search="search ?? ''" />

    <v-sheet v-else border rounded="lg" class="book"><SharedDmReferencePanel /></v-sheet>
  </v-container>
</template>

<script setup lang="ts">
import { CONDITIONS } from '~~/types/combat-conditions'

/** Rules: which roll to ask for, what a condition does, what was ruled before, and the DM Screen. */
const route = useRoute()
const TABS = ['checks', 'conditions', 'rulings', 'book']
const tab = ref(TABS.includes(String(route.query.tab)) ? String(route.query.tab) : 'checks')
const search = ref<string | null>('')

const fits = (text: string) => (search.value ?? '').toLowerCase().split(/\s+/).filter(Boolean).every(w => text.toLowerCase().includes(w))
const conditions = computed(() => CONDITIONS.filter(c => fits(`${c.name} ${c.rule}`)))
</script>

<style scoped>
.rules-search {
  min-width: 240px;
  max-width: 340px;
}
.checks {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  align-items: start;
  gap: 10px;
}
.check {
  padding: 10px 14px;
  border-left: 4px solid var(--ab) !important;
}
.check__name {
  font-size: 16px;
  font-weight: 700;
}
.book {
  height: calc(100dvh - var(--v-layout-top, 64px) - 110px);
}
.book > * {
  height: 100%;
}
</style>
