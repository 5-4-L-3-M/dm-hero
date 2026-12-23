<template>
  <!-- In the side panel: the tables with all their rows -->
  <div v-if="card.full" class="d-flex flex-column ga-2">
    <RollTablesCard v-for="tb in tables" :key="tb.id" :table="tb" compact :start-open="tb.id === card.focus" />
  </div>
  <!-- On the card: a die per table. Click it, it rolls. -->
  <div v-else class="d-flex flex-column h-100">
    <div ref="box" class="dice" :style="{ '--cols': cols }">
      <button v-for="tb in shown" :key="tb.id" type="button" class="bare die" :class="{ 'die--on': last?.table.id === tb.id, 'die--rolling': rolling === tb.id }" :disabled="!tb.rows.length" @click="roll(tb)">
        <span class="die__pic">
          <v-icon size="42" class="die__line">{{ dieIcon(tb) }}-outline</v-icon>
          <v-icon size="42" class="die__fill">{{ dieIcon(tb) }}</v-icon>
        </span>
        <span class="die__name">{{ tb.name }}</span>
      </button>
    </div>
    <!-- Always here, so a roll never pushes anything around -->
    <button type="button" class="bare rolled" :class="{ 'rolled--empty': !last }" :disabled="!last" @click="card.showAll(last!.table.id)">
      <template v-if="last">
        <span class="rolled__n">{{ last.total }}</span>
        <span class="rolled__text">{{ last.text }}</span>
      </template>
      <span v-else class="rolled__text">{{ tables.length ? $t('dashboardBoards.cards.rollTables.clickDie') : $t('dashboardBoards.cards.rollTables.hint') }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { SessionRow } from '~/composables/useSessionPlan'
import { cellsOf, parseDice, rollDice, rowFor, tableDice, type RollTable } from '~~/types/rollTable'

/** Roll tables as dice: the next session's first, then the others A to Z. */
const props = defineProps<{ campaignId: number, sessions: SessionRow[] }>()
const { t } = useI18n()
const card = useBoardCard()
card.searchable = true
const all = ref<RollTable[]>([])
const next = computed(() => [...props.sessions].sort((a, b) => (b.session_number ?? 0) - (a.session_number ?? 0) || b.id - a.id)[0] ?? null)
async function load() {
  all.value = await $fetch<RollTable[]>('/api/roll-tables', { query: { campaignId: props.campaignId } }).catch(() => [])
}
const { version } = useLiveRefresh()
watch([() => props.campaignId, version], load, { immediate: true })
const tables = computed(() => {
  const needle = card.q.toLowerCase().trim()
  const found = all.value.filter(tb => !needle || tb.name.toLowerCase().includes(needle)).sort((a, b) => a.name.localeCompare(b.name))
  const soon = (tb: RollTable) => tb.tags.some(tag => tag.kind === 'session' && tag.ref_id === next.value?.id)
  return [...found.filter(soon), ...found.filter(tb => !soon(tb))]
})

const box = ref<HTMLElement | null>(null)
const { cols, count } = useFit(box, 86, 92)
const shown = computed(() => tables.value.slice(0, count.value))
watchEffect(() => {
  card.hidden = card.full ? 0 : tables.value.length - shown.value.length
})

/** The drawing closest to the table's die */
function dieIcon(tb: RollTable) {
  const sides = parseDice(tableDice(tb))?.sides ?? 20
  const nearest = [4, 6, 8, 10, 12, 20].find(n => sides <= n) ?? 10 // d100 is rolled with d10s
  return `mdi-dice-d${nearest}`
}
const last = ref<{ table: RollTable, total: number, text: string } | null>(null)
const rolling = ref<number | null>(null)
function roll(tb: RollTable) {
  const r = rollDice(tableDice(tb))
  const row = rowFor(tb.rows, r.total)
  last.value = { table: tb, total: r.total, text: row ? cellsOf(row.result).filter(Boolean).join(' · ') : t('rollTables.noRow') }
  rolling.value = null
  requestAnimationFrame(() => {
    rolling.value = tb.id
  })
}
</script>

<style scoped>
.dice {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  grid-auto-rows: 86px;
  overflow: clip;
}
.die {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding-top: 4px;
}
.die__pic {
  position: relative;
  width: 42px;
  height: 42px;
  color: rgba(var(--v-theme-on-surface), 0.55);
}
.die__fill {
  position: absolute;
  inset: 0;
  color: var(--card);
  opacity: 0;
  transition: opacity 0.15s;
}
.die:hover .die__fill,
.die:focus-visible .die__fill,
.die--on .die__fill {
  opacity: 1;
}
.die--rolling .die__pic {
  animation: roll 0.45s ease-out;
}
@keyframes roll {
  from { transform: rotate(-200deg) scale(0.8); }
}
@media (prefers-reduced-motion: reduce) {
  .die--rolling .die__pic {
    animation: none;
  }
}
.die__name {
  max-width: 100%;
  padding: 0 4px;
  font-size: 0.75rem;
  line-height: 1.2;
  text-align: center;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.rolled {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 44px;
  flex-shrink: 0;
  padding: 0 10px;
  border-radius: 10px;
  text-align: left;
  background: color-mix(in srgb, var(--card) 14%, transparent);
}
.rolled--empty {
  opacity: 0.6;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.rolled__n {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--card);
}
.rolled__text {
  font-size: 0.8125rem;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
