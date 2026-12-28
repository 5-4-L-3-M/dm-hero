<template>
  <!-- In the side panel: the tables with all their rows -->
  <div v-if="card.full" class="d-flex flex-column ga-2">
    <RollTablesCard v-for="tb in tables" :key="tb.id" :table="tb" compact :start-open="tb.id === card.focus" />
  </div>
  <!-- One chart, open right on the card, for real dice -->
  <div v-else-if="open" class="rolls" :style="{ '--ab': colorOf(open.table) }">
    <div class="chart__top">
      <v-btn icon="mdi-arrow-left" size="small" variant="text" :title="$t('dashboardBoards.cards.rollTables.back')" :aria-label="$t('dashboardBoards.cards.rollTables.back')" @click="shown = null" />
      <h4 class="chart__name">{{ open.button.name }}</h4>
      <v-btn icon="mdi-dock-right" size="small" variant="text" :title="$t('dashboardBoards.cards.rollTables.side')" :aria-label="$t('dashboardBoards.cards.rollTables.side')" @click="card.showAll(open.table.id)" />
    </div>
    <!-- One chart per champion: whose -->
    <div v-if="open.button.who.length" class="who">
      <button v-for="(c, i) in open.button.who" :key="c.id" type="button" class="bare who__one" :class="{ 'who__one--on': open.button.tables[i] === open.table }" :aria-pressed="open.button.tables[i] === open.table" @click="show(open.button.tables[i]!)">
        <v-avatar size="40" color="surface-variant"><v-img v-if="c.image_url" :src="`/uploads/${c.image_url}`" cover position="top" /><b v-else>{{ c.name[0] }}</b></v-avatar>
        <span>{{ c.name.split(' ')[0] }}</span>
      </button>
    </div>
    <RollTablesRead :key="open.table.id" v-model="shown!.n" :table="open.table" fill />
  </div>
  <!-- A die per chart. Click it, the whole chart opens. -->
  <div v-else class="rolls">
    <div v-if="!tables.length" class="none">{{ $t('dashboardBoards.cards.rollTables.hint') }}</div>
    <div ref="box" class="groups" :style="{ '--cols': cols }">
      <section v-for="g in groups" :key="g.name" class="group" :style="{ '--ab': g.color, '--span': g.span }">
        <h4 class="group__name"><v-icon size="17">{{ groupIcon(g.name) }}</v-icon>{{ g.name }}</h4>
        <div class="dice">
          <button v-for="b in g.buttons" :key="b.key" type="button" class="bare die" :class="{ 'die--wide': g.wide }" @click="show(b.tables[0]!)">
            <span class="die__pic">
              <v-icon size="46" class="die__fill">{{ dieIcon(tableDice(b.tables[0]!)) }}</v-icon>
              <v-icon size="46">{{ dieIcon(tableDice(b.tables[0]!)) }}-outline</v-icon>
              <img v-if="b.face?.image" :src="`/uploads/${b.face.image}`" alt="" class="die__face" />
            </span>
            <span class="die__name">{{ b.name }}</span>
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<script lang="ts">
import { dieIcon, faceOf, groupIcon, rollButtons, tableDice, type RollTable } from '~~/types/rollTable'
import { runOf } from '~~/types/session-run'
import type { SessionRow } from '~/composables/useSessionPlan'
import { SCREEN_COLORS } from '~/utils/dmScreen'

/** The open chart and what was rolled: still there when you come back from another page */
const shown = ref<{ id: number, n: number | null } | null>(null)
</script>

<script setup lang="ts">
/** Roll tables as dice, by category in the colors of the Roll tables page. One table per champion is one button. */
const props = defineProps<{ campaignId: number, sessions: SessionRow[] }>()
const { t } = useI18n()
const tone = useThemeTone()
const party = usePartyStore()
const card = useBoardCard()
card.searchable = true
const all = ref<RollTable[]>([])
const next = computed(() => runOf(props.sessions)?.session ?? null)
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

const categories = computed(() => [...new Set(all.value.map(tb => tb.category).filter((c): c is string => !!c))].sort())
const colorOf = (tb: RollTable) => tone(SCREEN_COLORS[(categories.value.indexOf(tb.category ?? '') + 1) % SCREEN_COLORS.length]!)

const box = ref<HTMLElement | null>(null)
const fit = useFit(box, 86, 112)
const groups = computed(() => {
  const by = new Map<string, RollTable[]>()
  for (const tb of tables.value) by.set(tb.category ?? '', [...(by.get(tb.category ?? '') ?? []), tb])
  return [...by].map(([name, list]) => ({
    name: name || t('rollTables.general'),
    color: colorOf(list[0]!),
    buttons: rollButtons(list, party.party).map(b => ({ ...b, face: faceOf(b.tables[0]!) })),
  })).sort((a, b) => b.buttons.length - a.buttons.length || a.name.localeCompare(b.name))
    // A lone table lies beside its die, so two such groups share a row
    .map(g => ({ ...g, wide: g.buttons.length === 1 || cols.value === 1, span: g.buttons.length === 1 ? Math.max(1, Math.min(cols.value, Math.floor(cols.value / 2))) : Math.min(cols.value, g.buttons.length) }))
})
// No more columns than the biggest group fills
const cols = computed(() => {
  const sizes = new Map<string, number>()
  for (const tb of tables.value) sizes.set(tb.category ?? '', (sizes.get(tb.category ?? '') ?? 0) + 1)
  return Math.max(1, Math.min(fit.cols.value, Math.max(4, ...sizes.values())))
})

const show = (tb: RollTable) => (shown.value = { id: tb.id, n: null })
const open = computed(() => {
  for (const g of groups.value) for (const button of g.buttons) {
    const table = button.tables.find(tb => tb.id === shown.value?.id)
    if (table) return { button, table }
  }
  return null
})
// Searching goes back to the list
watch(() => card.q, () => (shown.value = null))
</script>

<style scoped>
.rolls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  container-type: inline-size;
}
.groups {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  align-content: start;
  gap: 12px 6px;
  /* Fades out where there's more to scroll to */
  padding-bottom: 20px;
  mask-image: linear-gradient(#000 calc(100% - 20px), transparent);
}
.group {
  grid-column: span var(--span);
  min-width: 0;
}
.group__name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: color-mix(in srgb, var(--ab) 80%, rgb(var(--v-theme-on-surface)));
}
.dice {
  display: grid;
  grid-template-columns: repeat(var(--span), minmax(0, 1fr));
  gap: 6px;
}
.die {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 8px 6px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--ab) 8%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ab) 16%, transparent);
  cursor: pointer;
  transition: background 0.15s, box-shadow 0.15s;
}
.die:hover,
.die:focus-visible {
  background: color-mix(in srgb, var(--ab) 20%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ab) 55%, transparent);
}
.die--wide {
  grid-column: 1 / -1;
  flex-direction: row;
  gap: 14px;
  padding: 7px 14px;
}
.die__pic {
  position: relative;
  flex: none;
  width: 46px;
  height: 46px;
  color: var(--ab);
}
.die__fill {
  position: absolute;
  inset: 0;
  opacity: 0.16;
}
.die__face {
  position: absolute;
  right: -10px;
  bottom: -4px;
  width: 25px;
  height: 25px;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
  object-fit: cover;
  object-position: top;
}
.die__name {
  max-width: 100%;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: anywhere;
}
.die--wide .die__name {
  text-align: left;
}
.none {
  font-size: 0.8125rem;
  opacity: 0.65;
}
.chart__top {
  display: flex;
  flex: none;
  gap: 6px;
  align-items: center;
  margin-bottom: -4px;
}
.chart__name {
  flex: 1;
  min-width: 0;
  font-size: 1.0625rem;
  font-weight: 700;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.who {
  display: flex;
  flex: none;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.who__one {
  display: grid;
  flex: 1 0 52px;
  justify-items: center;
  gap: 2px;
  padding: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  border-radius: 10px;
  cursor: pointer;
  opacity: 0.7;
}
.who__one:hover,
.who__one:focus-visible,
.who__one--on {
  background: color-mix(in srgb, var(--ab) 25%, transparent);
  opacity: 1;
}
/* Too narrow for words beside the number: they go under it */
@container (max-width: 130px) {
  .die--wide {
    flex-direction: column;
    gap: 4px;
    padding: 8px 4px;
  }
  .die--wide .die__name {
    text-align: center;
  }
}
</style>
