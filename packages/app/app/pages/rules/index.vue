<template>
  <v-container fluid>
    <div class="d-flex align-center flex-wrap ga-3 mb-3">
      <h1 class="text-headline-medium font-weight-bold"><v-icon icon="mdi-book-open-page-variant" size="30" class="mr-2" color="primary" />{{ $t('nav.rules') }}</h1>
      <v-text-field v-model="search" :placeholder="$t('rules.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details clearable class="rules-search" />
      <v-spacer />
      <v-tabs v-model="tab" color="primary" density="comfortable">
        <v-tab value="checks" prepend-icon="mdi-dice-d20-outline">{{ $t('rules.checks') }}</v-tab>
        <v-tab value="conditions" prepend-icon="mdi-alert-circle-outline">{{ $t('party.conditions') }}</v-tab>
        <v-tab value="rulings" prepend-icon="mdi-gavel">{{ $t('rules.rulings') }}</v-tab>
        <v-tab value="book" prepend-icon="mdi-text-box-multiple-outline">{{ $t('rules.book') }}</v-tab>
      </v-tabs>
    </div>

    <template v-if="tab === 'checks'">
      <div class="d-flex flex-wrap ga-2 mb-3">
        <span v-for="d in DCS" :key="d.dc" class="dc" :style="{ '--dc': d.color }"><strong>{{ d.dc }}</strong> {{ $t(`rules.dc.${d.key}`) }}</span>
      </div>
      <div class="checks">
        <v-sheet v-for="c in checks" :key="c.key" border rounded="lg" class="check" :style="{ '--ab': ABILITY_COLORS[c.ability] }">
          <div class="d-flex align-center ga-2">
            <span class="check__name">{{ c.name }}</span>
            <span class="check__ability">{{ c.ability.toUpperCase() }}</span>
            <v-spacer />
            <v-btn v-if="editing !== c.key" icon="mdi-pencil" size="x-small" variant="text" class="check__pen" :aria-label="$t('common.edit')" @click="edit(c)" />
          </div>
          <template v-if="editing === c.key">
            <v-textarea v-model="draft.when" :label="$t('rules.when')" rows="1" auto-grow density="compact" variant="outlined" hide-details class="my-2" />
            <v-textarea v-model="draft.examples" :label="$t('rules.examples')" rows="2" auto-grow density="compact" variant="outlined" hide-details />
            <div class="d-flex ga-1 mt-2">
              <v-btn size="small" variant="text" @click="save(c.key, null)">{{ $t('rules.original') }}</v-btn>
              <v-spacer />
              <v-btn size="small" variant="text" @click="editing = null">{{ $t('common.cancel') }}</v-btn>
              <v-btn size="small" variant="flat" color="primary" @click="save(c.key, draft)">{{ $t('common.save') }}</v-btn>
            </div>
          </template>
          <template v-else>
            <div class="check__when">{{ c.when }}</div>
            <ul class="check__examples"><li v-for="(x, i) in c.examples.split(/(?<=[.!?])\s+/)" :key="i">{{ x.replace(/\.$/, '') }}</li></ul>
          </template>
        </v-sheet>
      </div>
      <div v-if="!checks.length" class="text-medium-emphasis">{{ $t('rules.noMatch') }}</div>
    </template>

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
import { ABILITY_COLORS, DEFAULT_CHECKS, type CheckEdits, type CheckGuide } from '~~/types/checks'

/** Rules: which roll to ask for, what a condition does, what was ruled before, and the DM Screen. */
const campaign = useCampaignStore()
const route = useRoute()
const TABS = ['checks', 'conditions', 'rulings', 'book']
const tab = ref(TABS.includes(String(route.query.tab)) ? String(route.query.tab) : 'checks')
const search = ref<string | null>('')
const edits = ref<CheckEdits>({})
const editing = ref<string | null>(null)
const draft = ref({ when: '', examples: '' })
const DCS = [
  { dc: 5, key: 'veryEasy', color: '#3fa777' }, { dc: 10, key: 'easy', color: '#3fa777' }, { dc: 15, key: 'medium', color: '#d19a2a' },
  { dc: 20, key: 'hard', color: '#e5704b' }, { dc: 25, key: 'veryHard', color: '#d9534f' }, { dc: 30, key: 'impossible', color: '#d9534f' },
]

watch(() => campaign.activeCampaignIdNumber, async (id) => {
  edits.value = id ? await $fetch<CheckEdits>('/api/checks', { query: { campaignId: id } }).catch(() => ({})) : {}
}, { immediate: true })

const fits = (text: string) => (search.value ?? '').toLowerCase().split(/\s+/).filter(Boolean).every(w => text.toLowerCase().includes(w))
const checks = computed(() => DEFAULT_CHECKS.map(c => ({ ...c, ...edits.value[c.key] })).filter(c => fits(`${c.name} ${c.ability} ${c.when} ${c.examples}`)))
const conditions = computed(() => CONDITIONS.filter(c => fits(`${c.name} ${c.rule}`)))

function edit(c: CheckGuide) {
  draft.value = { when: c.when, examples: c.examples }
  editing.value = c.key
}
async function save(key: string, change: { when: string, examples: string } | null) {
  const { [key]: _old, ...rest } = edits.value
  edits.value = await $fetch<CheckEdits>('/api/checks', { method: 'PUT', body: { campaignId: campaign.activeCampaignIdNumber, edits: change ? { ...rest, [key]: change } : rest } })
  editing.value = null
}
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
.check__ability {
  padding: 0 7px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 700;
  background: color-mix(in srgb, var(--ab) 22%, transparent);
}
.check__pen {
  opacity: 0.4;
}
.check:hover .check__pen,
.check__pen:focus-visible {
  opacity: 1;
}
.check__when {
  margin: 2px 0 6px;
  font-weight: 600;
}
.check__examples {
  padding-left: 1.1em;
  font-size: 14px;
  opacity: 0.8;
}
.dc {
  padding: 3px 12px;
  border-radius: 12px;
  font-size: 13px;
  background: color-mix(in srgb, var(--dc) 20%, transparent);
}
.book {
  height: calc(100dvh - var(--v-layout-top, 64px) - 110px);
}
.book > * {
  height: 100%;
}
</style>
