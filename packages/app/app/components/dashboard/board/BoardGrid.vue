<template>
  <div ref="boardEl" class="board">
    <!-- While arranging: add a card, start over, how cards behave. Follows along when you scroll -->
    <div v-if="arranging" class="arrange">
      <v-menu>
        <template #activator="{ props: menuProps }">
          <v-btn v-bind="menuProps" size="small" variant="tonal" color="primary" prepend-icon="mdi-plus">{{ $t('dashboardBoards.addCard') }}</v-btn>
        </template>
        <v-list density="compact">
          <v-list-item v-for="type in CARD_TYPES" :key="type" :prepend-icon="CARD_ICONS[type]" :title="$t(`dashboardBoards.cards.${type}.title`)" @click="type === 'entry' ? (picking = true) : addCard(type)">
            <template #append>
              <v-icon v-if="layout.some(c => c.type === type)" size="small" color="success">mdi-check</v-icon>
            </template>
          </v-list-item>
        </v-list>
      </v-menu>
      <!-- Which person, place, item … gets the card -->
      <v-dialog v-model="picking" max-width="420">
        <v-card class="pa-4" :title="$t('dashboardBoards.cards.entry.title')">
          <v-autocomplete autofocus :items="story.entities" item-title="name" item-value="id" return-object :placeholder="$t('common.search')" prepend-inner-icon="mdi-magnify" variant="outlined" hide-details auto-select-first :model-value="null" @update:model-value="e => e && addEntry(e)">
            <template #item="{ props: item, item: row }">
              <v-list-item v-bind="item"><template #prepend><SharedEntityIcon :id="row.id" :type="row.type" size="18" class="mr-3" /></template></v-list-item>
            </template>
          </v-autocomplete>
        </v-card>
      </v-dialog>
      <v-btn size="small" variant="text" prepend-icon="mdi-restore" @click="resetBoard">{{ $t('dashboardBoards.reset') }}</v-btn>
      <v-btn size="small" :variant="freePlace ? 'flat' : 'text'" :color="freePlace ? 'primary' : undefined" :prepend-icon="freePlace ? 'mdi-cursor-move' : 'mdi-arrow-collapse-up'" @click="freePlace = !freePlace">
        {{ freePlace ? $t('dashboardBoards.freePlace') : $t('dashboardBoards.snapUp') }}
        <v-tooltip activator="parent" location="top" max-width="280">{{ $t('dashboardBoards.freePlaceHint') }}</v-tooltip>
      </v-btn>
      <v-btn v-if="layout.length" size="small" variant="text" :prepend-icon="allLocked ? 'mdi-lock-open-variant-outline' : 'mdi-lock-outline'" @click="lockAll(!allLocked)">
        {{ allLocked ? $t('dashboardBoards.unlockAll') : $t('dashboardBoards.lockAll') }}
      </v-btn>
      <v-spacer />
      <v-btn size="small" variant="flat" color="primary" prepend-icon="mdi-check" @click="arranging = false">{{ $t('dashboardBoards.done') }}</v-btn>
    </div>
    <div v-else-if="loaded && !layout.length" class="board__empty">
      <v-btn variant="tonal" color="primary" prepend-icon="mdi-plus" @click="arranging = true">{{ $t('dashboardBoards.empty') }}</v-btn>
    </div>

    <ClientOnly>
      <GridLayout
        v-model:layout="layout"
        :col-num="GRID_COLS"
        :row-height="GRID_ROW"
        :margin="[0, 0]"
        :is-draggable="arranging"
        :is-resizable="arranging"
        :vertical-compact="!freePlace"
        use-css-transforms
        restore-on-drag
        @layout-updated="onLayoutUpdated"
      >
        <GridItem
          v-for="c in layout"
          :key="c.i"
          :i="c.i"
          :x="c.x"
          :y="c.y"
          :w="c.w"
          :h="c.h"
          :static="!!c.static"
          :min-w="4"
          :min-h="3"
          drag-allow-from=".drag-handle"
          @moved="settle(c.i, 'moved')"
          @resized="settle(c.i, 'resized')"
        >
          <CardFrame
            :title="titleOf(c)"
            :icon="CARD_ICONS[c.type]"
            :color="CARD_COLORS[c.type]"
            :arranging="arranging"
            :flush="c.type === 'map' || c.type === 'reference'"
            :bare="c.type === 'search'"
            :paper="c.type === 'scratchpad'"
            :expandable="CARDS_WITH_MORE.includes(c.type)"
            :locked="!!c.static"
            :data-card="c.i"
            @lock="setLocked(c.i, !c.static)"
            @remove="removeCard(c.i)"
            @show-all="showAll(c.i, $event)"
          >
            <CardBody :card="c" :campaign-id="campaignId" :sessions="sessions" @config="setConfig(c.i, $event)" @shape="fitToMap(c.i, $event)" />
          </CardFrame>
        </GridItem>
      </GridLayout>
      <!-- "Show all": the same card, with everything on it -->
      <SharedSidePage v-if="opened" :key="opened.i" :model-value="true" :title="titleOf(opened)" :icon="CARD_ICONS[opened.type]" :color="CARD_COLORS[opened.type]" @update:model-value="v => { if (!v) openedId = null }">
        <CardFrame
          :key="`${opened.i}-${openedTimes}`"
          full
          :focus="openedAt"
          :title="titleOf(opened)"
          :icon="CARD_ICONS[opened.type]"
          :color="CARD_COLORS[opened.type]"
        >
          <CardBody :card="opened" :campaign-id="campaignId" :sessions="sessions" @config="setConfig(opened.i, $event)" />
        </CardFrame>
      </SharedSidePage>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
import { GridItem, GridLayout } from 'grid-layout-plus'
import CardFrame from './CardFrame.vue'
import CardBody from './CardBody.vue'
import type { SessionRow } from '~/composables/useSessionPlan'
import { CARD_COLORS, CARD_ICONS, CARD_SIZES, CARD_TYPES, CARDS_WITH_MORE, GRID_COLS, GRID_ROW, besideLocked, freeSpot, mapCardWidth, stopAtLocked, withEntryCard, type CardType, type DashboardCard } from '~~/types/dashboard'

/** One arrangeable dashboard: cards on a fine grid, saved per campaign. */
const props = defineProps<{
  board: string
  campaignId: number
  sessions: SessionRow[]
}>()

const dash = useDashboardStore()
const story = useStoryBoardStore()
const rep = useReputationStore()

const arranging = defineModel<boolean>('arranging', { default: false })
const loaded = ref(false)
// Free placement: cards stay exactly where you drop them (gaps allowed). The other way, they slide up.
const freePlace = ref(true)
onMounted(() => {
  try {
    freePlace.value = localStorage.getItem(`dmhero-dash-place-${props.board}`) !== 'up'
  }
  catch {
    // storage not available: just use the default
  }
})
watch(freePlace, (v) => {
  try {
    localStorage.setItem(`dmhero-dash-place-${props.board}`, v ? 'free' : 'up')
  }
  catch {
    // storage not available: just use the default
  }
})
const layout = ref<DashboardCard[]>([])

watch(() => [props.campaignId, props.board] as const, async ([id, board]) => {
  story.load(id)
  rep.load(id)
  await dash.load(id, board)
  layout.value = (dash.layouts[board] ?? []).map(c => ({ ...c }))
  loaded.value = true
}, { immediate: true })

// Claude changed the board from outside: take it over, unless it's being arranged right now
const { version: liveVersion } = useLiveRefresh()
watch(liveVersion, async () => {
  if (arranging.value || saveTimer) return
  await dash.load(props.campaignId, props.board, true)
  layout.value = (dash.layouts[props.board] ?? []).map(c => ({ ...c }))
})

// A card put here from somewhere else in the app (the side panel, a right click)
watch(() => dash.layouts[props.board], (cards) => {
  if (!loaded.value || saveTimer || !cards || cards.length === layout.value.length) return
  layout.value = cards.map(c => ({ ...c }))
})

let saveTimer: ReturnType<typeof setTimeout> | null = null
function persist() {
  if (saveTimer) clearTimeout(saveTimer)
  const board = props.board
  saveTimer = setTimeout(() => {
    saveTimer = null
    dash.save(board, layout.value.map(({ i, type, x, y, w, h, static: locked, config }) => ({ i, type, x, y, w, h, ...(locked ? { static: true } : {}), ...(config ? { config } : {}) })))
  }, 400)
}
function onLayoutUpdated() {
  if (arranging.value) persist()
}

function addCard(type: CardType) {
  const size = CARD_SIZES[type]
  let n = 1
  while (layout.value.some(c => c.i === `${type}${n}`)) n++
  layout.value = [...layout.value, { i: `${type}${n}`, type, ...freeSpot(layout.value, size.w, size.h), w: size.w, h: size.h }]
  persist()
  flash(`${type}${n}`)
}
const { t } = useI18n()
const titleOf = (c: DashboardCard) => (c.type === 'entry' && c.config?.name ? String(c.config.name) : t(`dashboardBoards.cards.${c.type}.title`))
const picking = ref(false)
function addEntry(e: { id: number, name: string, type: string }) {
  picking.value = false
  layout.value = withEntryCard(layout.value, { entry: e.type, id: e.id, name: e.name })
  persist()
  const card = layout.value.find(c => c.type === 'entry' && c.config?.id === e.id && !c.config.document)
  if (card) flash(card.i)
}
/** It may have landed out of sight */
function flash(i: string) {
  setTimeout(() => {
    const el = boardEl.value?.querySelector(`[data-card="${i}"]`)
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    el?.animate([{ boxShadow: '0 0 0 4px rgb(var(--v-theme-primary))' }, { boxShadow: '0 0 0 4px transparent' }], 1400)
  }, 250)
}
/** Locked cards stay put, whatever is dragged or dropped around them */
function setLocked(i: string, locked: boolean) {
  layout.value = layout.value.map(c => (c.i === i ? { ...c, static: locked } : c))
  persist()
}
/** Let go on top of a locked card: it goes right beside it instead of under or over it */
function settle(i: string, how: 'moved' | 'resized') {
  // The grid writes the new place down first
  setTimeout(() => {
    const c = layout.value.find(x => x.i === i)
    const change = c && (how === 'moved' ? besideLocked(layout.value, c) : stopAtLocked(layout.value, c))
    if (!c || !change || Object.entries(change).every(([k, v]) => c[k as 'x'] === v)) return
    layout.value = layout.value.map(x => (x.i === i ? { ...x, ...change } : x))
    persist()
  })
}
const allLocked = computed(() => layout.value.length > 0 && layout.value.every(c => c.static))
function lockAll(locked: boolean) {
  layout.value = layout.value.map(c => ({ ...c, static: locked }))
  persist()
}
function removeCard(i: string) {
  layout.value = layout.value.filter(c => c.i !== i)
  persist()
}
function setConfig(i: string, changes: Record<string, unknown>) {
  const c = layout.value.find(x => x.i === i)
  if (!c) return
  c.config = { ...(c.config ?? {}), ...changes }
  persist()
}
/**
 * A map card gets the width its map needs, once for each map you pick. Its height
 * stays, the cards around it aren't pushed, and a size set by hand after that is kept.
 */
const boardEl = ref<HTMLElement | null>(null)
useCalmDrag(boardEl, arranging)
function fitToMap(i: string, { mapId, aspect }: { mapId: number, aspect: number }) {
  const c = layout.value.find(x => x.i === i)
  const width = boardEl.value?.clientWidth
  if (!c || !width || arranging.value || c.static || c.config?.fitted === mapId) return
  const w = mapCardWidth(c, layout.value, aspect, width)
  layout.value = layout.value.map(x => (x.i === i ? { ...x, w, config: { ...(x.config ?? {}), fitted: mapId } } : x))
  persist()
}
async function resetBoard() {
  await dash.reset(props.board)
  layout.value = (dash.layouts[props.board] ?? []).map(c => ({ ...c }))
}

const openedId = ref<string | null>(null)
const openedAt = ref<string | number | null>(null)
const openedTimes = ref(0)
const tabs = useEntityTabsStore()
const opened = computed(() => layout.value.find(c => c.i === openedId.value) ?? null)
function showAll(i: string, focus: string | number | null) {
  openedAt.value = focus
  openedId.value = i
  // Asked for again: start over there, and in front of whatever tab is open by now
  openedTimes.value++
  tabs.showPage()
}
</script>

<style scoped>
/* The gap between cards sits inside each grid cell */
.board {
  margin: 0 -6px;
}
.board :deep(.vgl-item) {
  padding: 6px;
}
.arrange {
  position: sticky;
  top: 8px;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0 6px 10px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.14), 0 4px 14px rgba(0, 0, 0, 0.28);
  transition: opacity 0.15s;
}
/* Out of the way of a card on the move */
.board:has(.vgl-item--dragging, .vgl-item--resizing) .arrange {
  opacity: 0.15;
  pointer-events: none;
}
.board__empty {
  display: flex;
  justify-content: center;
  padding: 48px 0;
}
.board :deep(.vgl-item--placeholder) {
  background: rgba(var(--v-theme-primary), 0.2);
  border-radius: 12px;
}
.board :deep(.vgl-item__resizer) {
  z-index: 3;
}
</style>
