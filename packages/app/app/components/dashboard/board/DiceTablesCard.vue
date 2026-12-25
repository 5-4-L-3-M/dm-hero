<template>
  <!-- In the side panel: the tables with all their rows -->
  <div v-if="card.full" class="d-flex flex-column ga-2">
    <RollTablesCard v-for="tb in tables" :key="tb.id" :table="tb" compact :start-open="tb.id === card.focus" />
  </div>
  <!-- On the card: what came up on top, then a die per table. Click it, it rolls. -->
  <div v-else class="rolls">
    <div v-if="asking" class="rolled rolled--who" :style="{ '--ab': colorOf(asking.tables[0]!) }">
      <b class="rolled__name">{{ $t('dashboardBoards.cards.rollTables.whom') }}</b>
      <div class="who">
        <button v-for="(c, i) in asking.who" :key="c.id" type="button" class="bare who__one" @click="roll(asking.tables[i]!, asking, c)">
          <v-avatar size="46" color="surface-variant"><v-img v-if="c.image_url" :src="`/uploads/${c.image_url}`" cover position="top" /><b v-else>{{ c.name[0] }}</b></v-avatar>
          <span>{{ c.name.split(' ')[0] }}</span>
        </button>
      </div>
    </div>
    <div v-else-if="last" class="rolled" :style="{ '--ab': colorOf(last.table) }">
      <button v-if="last.who" type="button" class="bare" :title="$t('dashboardBoards.cards.rollTables.others')" :aria-label="$t('dashboardBoards.cards.rollTables.others')" @click="asking = last.from">
        <v-avatar size="46" color="surface-variant"><v-img v-if="last.who.image_url" :src="`/uploads/${last.who.image_url}`" cover position="top" /><b v-else>{{ last.who.name[0] }}</b></v-avatar>
      </button>
      <span class="rolled__n">{{ last.total }}</span>
      <div class="rolled__body" aria-live="polite">
        <button type="button" class="bare rolled__name" @click="card.showAll(last.table.id)">{{ last.table.name }}</button>
        <RollTablesCells v-if="last.row" :row="last.row" />
        <div v-else>{{ $t('rollTables.noRow') }}</div>
      </div>
      <v-btn icon="mdi-refresh" size="small" variant="text" :title="$t('dashboardBoards.cards.rollTables.again')" :aria-label="$t('dashboardBoards.cards.rollTables.again')" @click="roll(last.table, last.from, last.who)" />
    </div>
    <div v-else class="rolled rolled--empty">{{ tables.length ? $t('dashboardBoards.cards.rollTables.clickDie') : $t('dashboardBoards.cards.rollTables.hint') }}</div>

    <div ref="box" class="groups" :style="{ '--cols': cols }">
      <section v-for="g in groups" :key="g.name" class="group" :style="{ '--ab': g.color, '--span': g.span }">
        <h4 class="group__name"><v-icon size="17">{{ groupIcon(g.name) }}</v-icon>{{ g.name }}</h4>
        <div class="dice">
          <button v-for="b in g.buttons" :key="b.key" type="button" class="bare die" :class="{ 'die--on': (asking ?? last?.from)?.key === b.key, 'die--rolling': rolling === b.key, 'die--wide': g.wide }" :disabled="!b.tables.some(tb => tb.rows.length)" @click="press(b)">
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
import type { PartyStatusEntry } from '~~/types/party-status'
import { dieIcon, faceOf, groupIcon, rollButtons, rollDice, rowFor, tableDice, type RollButton, type RollTable, type RollTableRow } from '~~/types/rollTable'
import { runOf } from '~~/types/session-run'
import type { SessionRow } from '~/composables/useSessionPlan'
import { SCREEN_COLORS } from '~/utils/dmScreen'

interface Rolled { table: RollTable, from: RollButton<PartyStatusEntry>, who: PartyStatusEntry | null, total: number, row: RollTableRow | null }
/** Still there when you come back from another page */
const last = ref<Rolled | null>(null)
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
  if (last.value && !all.value.some(tb => tb.id === last.value!.table.id)) last.value = null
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

const asking = ref<RollButton<PartyStatusEntry> | null>(null)
const rolling = ref<string | null>(null)
function press(b: RollButton<PartyStatusEntry>) {
  if (b.who.length) asking.value = asking.value?.key === b.key ? null : b
  else roll(b.tables[0]!, b, null)
}
function roll(tb: RollTable, from: RollButton<PartyStatusEntry>, who: PartyStatusEntry | null) {
  const { total } = rollDice(tableDice(tb))
  last.value = { table: tb, from, who, total, row: rowFor(tb.rows, total) }
  asking.value = null
  rolling.value = null
  requestAnimationFrame(() => {
    rolling.value = from.key
  })
}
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
.die--on,
.die--on:hover {
  background: color-mix(in srgb, var(--ab) 22%, transparent);
  box-shadow: inset 0 0 0 1.5px var(--ab);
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
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: anywhere;
}
.die--wide .die__name {
  text-align: left;
}
.rolled {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
  height: 86px;
  padding: 8px 8px 8px 14px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--ab) 16%, transparent);
}
.rolled--empty {
  font-size: 0.8125rem;
  opacity: 0.65;
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.rolled__n {
  min-width: 34px;
  font-size: 2rem;
  font-weight: 800;
  line-height: 1;
  text-align: center;
  color: var(--ab);
}
.rolled__body {
  flex: 1;
  min-width: 0;
  max-height: 100%;
  overflow-y: auto;
  font-size: 0.9375rem;
}
.rolled__name {
  font-size: 0.8125rem;
  font-weight: 700;
  text-align: left;
  color: color-mix(in srgb, var(--ab) 80%, rgb(var(--v-theme-on-surface)));
}
.who {
  display: flex;
  flex: 1;
  justify-content: space-around;
  gap: 4px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.who__one {
  display: grid;
  flex: none;
  justify-items: center;
  gap: 2px;
  padding: 4px;
  font-size: 0.75rem;
  font-weight: 600;
  border-radius: 10px;
  cursor: pointer;
}
.who__one:hover,
.who__one:focus-visible {
  background: color-mix(in srgb, var(--ab) 25%, transparent);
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
@container (max-width: 260px) {
  .rolled:not(.rolled--empty) {
    flex-wrap: wrap;
    align-content: flex-start;
    height: 148px;
    gap: 6px 12px;
  }
  .rolled .rolled__body {
    order: 1;
    flex: 1 0 100%;
    max-height: 78px;
  }
  .rolled__n {
    flex: 1;
    text-align: left;
  }
}
</style>
