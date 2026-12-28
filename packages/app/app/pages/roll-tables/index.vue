<template>
  <v-container fluid class="roll-page">
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-dice-multiple" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>

    <div v-else ref="listEl">
      <UiPageHeader :title="$t('rollTables.title')" icon="mdi-dice-multiple" color="#9575cd" :count="shown.length" help="rollTables">
        <v-text-field v-model="search" :placeholder="$t('rollTables.search')" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details clearable />
        <template #actions>
          <v-btn color="primary" variant="flat" prepend-icon="mdi-plus" @click="openNew">{{ $t('rollTables.new') }}</v-btn>
        </template>
      </UiPageHeader>

      <SharedListBar :list="bar" no-search no-view />

      <v-progress-linear v-if="loading" indeterminate class="mb-3" />
      <div v-if="!loading && !shown.length" class="text-center text-medium-emphasis py-12">
        <v-icon size="48" class="mb-2">mdi-dice-multiple-outline</v-icon>
        <div class="text-title-medium">{{ tables.length ? $t('rollTables.noMatch') : $t('rollTables.empty') }}</div>
        <div v-if="!tables.length" class="text-body-medium">{{ $t('rollTables.emptyHint') }}</div>
      </div>

      <template v-for="g in groups" :key="g.name">
        <button type="button" class="bare roll-group" :style="{ '--ab': tone(g.color) }" :aria-expanded="!isOpen(`rolls-folded ${g.name}`)" @click="toggle(`rolls-folded ${g.name}`)">
          <v-icon size="20">{{ isOpen(`rolls-folded ${g.name}`) ? 'mdi-chevron-right' : 'mdi-chevron-down' }}</v-icon>{{ g.name }}<small>{{ g.tables.length }}</small>
        </button>
        <div v-if="search || !isOpen(`rolls-folded ${g.name}`)" class="roll-grid">
          <div v-for="n in columns" :key="n" class="roll-col">
            <RollTablesCard v-for="tb in g.tables.filter((_, i) => i % columns === n - 1)" :key="tb.id" :table="tb" :color="g.color" :search="search ?? ''" @edit="openEdit" @delete="remove" @changed="changed" />
          </div>
        </div>
      </template>

      <RollTablesEditor v-model="editorOpen" :table="editing" :categories="categories" @saved="load" />
    </div>
  </v-container>
</template>

<script setup lang="ts">
import type { RollTable } from '~~/types/rollTable'
import { SCREEN_COLORS } from '~/utils/dmScreen'

/** All roll tables: by category, searchable; tag them to quests, places and sessions. */
const { t } = useI18n()
const tone = useThemeTone()
const { isOpen, toggle } = useOpenSections()
const campaign = useCampaignStore()
const campaignId = computed(() => campaign.activeCampaignIdNumber)
const tables = ref<RollTable[]>([])
const loading = ref(false)
const search = ref('')
const editorOpen = ref(false)
const editing = ref<RollTable | null>(null)

async function load() {
  if (!campaignId.value) return
  loading.value = true
  try {
    tables.value = await $fetch<RollTable[]>('/api/roll-tables', { query: { campaignId: campaignId.value } })
  }
  finally {
    loading.value = false
  }
}
watch(campaignId, load, { immediate: true })

const categories = computed(() => [...new Set(tables.value.map(x => x.category).filter((x): x is string => !!x))].sort())
const found = computed(() => {
  const q = (search.value ?? '').toLowerCase().trim()
  return tables.value.filter(x => !q || x.name.toLowerCase().includes(q) || x.rows.some(r => r.result.toLowerCase().includes(q)) || x.tags.some(tg => tg.name.toLowerCase().includes(q)))
})
const colorOf = (name: string) => SCREEN_COLORS[(categories.value.indexOf(name) + 1) % SCREEN_COLORS.length]!
const bar = useGrowingList({
  key: 'roll-tables',
  own: true,
  items: () => found.value,
  name: x => x.name,
  kinds: (x) => {
    const name = x.category || t('rollTables.general')
    return [{ key: name, label: name, icon: 'mdi-dice-multiple', color: colorOf(name) }]
  },
})
const shown = computed(() => bar.shown)
const groups = computed(() => {
  const out: Array<{ name: string, color: string, tables: RollTable[] }> = []
  for (const tb of shown.value) {
    const name = tb.category || t('rollTables.general')
    let g = out.find(x => x.name === name)
    // By its place among all categories, so searching doesn't change it
    if (!g) out.push(g = { name, color: colorOf(name), tables: [] })
    g.tables.push(tb)
  }
  return out
})

// Real columns: a tall table only moves what's under it, never the one beside it
const listEl = ref<HTMLElement | null>(null)
const columns = ref(3)
const resize = import.meta.client ? new ResizeObserver(([e]) => (columns.value = Math.max(1, Math.floor((e!.contentRect.width + 12) / 352)))) : null
watch(listEl, (el) => {
  resize?.disconnect()
  if (el) resize?.observe(el)
})
onBeforeUnmount(() => resize?.disconnect())

function changed(tb: RollTable) {
  tables.value = tables.value.map(x => x.id === tb.id ? tb : x)
}
function openNew() {
  editing.value = null
  editorOpen.value = true
}
function openEdit(tb: RollTable) {
  editing.value = tb
  editorOpen.value = true
}
async function remove(tb: RollTable) {
  if (!window.confirm(t('rollTables.confirmDelete', { name: tb.name }))) return
  await $fetch(`/api/roll-tables/${tb.id}`, { method: 'DELETE' })
  await load()
}
</script>

<style scoped>
.roll-group {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 14px 0 8px;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
  color: color-mix(in srgb, var(--ab) 75%, rgb(var(--v-theme-on-surface)));
}
.roll-group small {
  padding: 0 8px;
  font-size: 12px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--ab) 20%, transparent);
}
.roll-grid {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.roll-col {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
</style>
