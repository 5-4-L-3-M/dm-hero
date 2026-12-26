<template>
  <RunScene
    v-if="scene"
    :beat="scene"
    :side="!card.full"
    :class="{ 'run-open': !card.full }"
    :quest="groupOf(scene)?.cluster?.title"
    :color="colorOf(groupOf(scene)?.key)"
    :before="around[at - 1]"
    :after="around[at + 1]"
    @back="openId = null"
    @side="card.showAll(scene.id)"
    @go="openId = $event"
    @played="markPlayed(scene)"
  />
  <div v-else ref="root" class="run" :class="{ 'run--card': !card.full }">
    <div class="run-head">
      <span class="run-head__title"><b>{{ runLabel }}</b><template v-if="run?.session && !run.session.title.startsWith(runLabel)"> {{ run.session.title }}</template></span>
      <span class="run-head__switch" role="group">
        <button v-for="v in VIEWS" :key="v.key" type="button" class="bare" :class="{ on: view === v.key }" :aria-pressed="view === v.key" :aria-label="$t(`dashboardBoards.cards.nextSession.${v.key}`)" @click="setView(v.key)">
          <v-icon size="17">{{ v.icon }}</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t(`dashboardBoards.cards.nextSession.${v.key}`) }}</v-tooltip>
        </button>
      </span>
      <NuxtLink to="/tonight" class="run-head__go" :title="$t('nav.tonight')"><v-icon size="15">mdi-weather-night</v-icon><span>{{ $t('nav.tonight') }}</span></NuxtLink>
    </div>
    <!-- Running timers stay in reach: click a slice to fill it -->
    <StoryClocks v-if="card.full" dense class="mb-3" />
    <div v-else-if="story.liveClocks.length" class="run-clocks">
      <span v-for="c in story.liveClocks" :key="c.id" class="run-clock">
        <ClockDial :size="c.clock_size" :filled="c.clock_filled" :color="c.clock_filled >= c.clock_size ? 'error' : 'warning'" :diameter="26" @update:filled="story.updateClock(c.id, { clock_filled: $event })" />
        {{ c.label }}
      </span>
    </div>
    <div v-if="lastPlayed" class="run-played">
      <v-icon size="15">mdi-check</v-icon><span>{{ $t('dashboardBoards.cards.nextSession.markedPlayed', { title: lastPlayed.title }) }}</span>
      <button type="button" class="bare" @click="undoPlayed">{{ $t('dashboardBoards.cards.nextSession.undo') }}</button>
    </div>

    <div v-if="tray.length" class="run-parts">
      <template v-for="g in shownParts" :key="g">
        <component :is="card.full ? 'div' : 'button'" class="bare run-part" :class="`run-part--${g}`" :type="card.full ? undefined : 'button'" :style="{ '--part': partColor(g), '--below': `${34 * (shownParts.length - 1 - shownParts.indexOf(g))}px`, '--above': `${34 * shownParts.indexOf(g)}px` }" @click="jump(g)">
          <v-icon size="17">{{ RUN_GROUP_LOOK[g].icon }}</v-icon>
          <b>{{ $t(`dashboardBoards.cards.nextSession.groups.${g}`) }}</b>
          <small>{{ parts[g].length }}</small>
        </component>
        <!-- By quest: the scenes under their quest's name -->
        <div v-if="view === 'byQuest' && g !== 'place'" :data-part="g" :class="`run-list--${g}`">
          <template v-for="q in questsOf(g)" :key="q.key">
            <div class="run-quest" :style="{ '--quest': colorOf(q.key) }">
              <div class="run-quest__head">
                <v-icon size="16">{{ q.cluster ? 'mdi-script-text' : 'mdi-creation' }}</v-icon>
                <b>{{ q.cluster?.title ?? $t('dashboardBoards.cards.nextSession.loose') }}</b>
                <button v-if="q.cluster?.notes || q.cluster?.quest_id" type="button" class="bare" :aria-label="$t('dashboardBoards.cards.nextSession.questNotes')" :aria-expanded="notes === q.key" @click="notes = notes === q.key ? null : q.key">
                  <v-icon size="18">{{ notes === q.key ? 'mdi-chevron-up' : 'mdi-text-box-outline' }}</v-icon>
                  <v-tooltip activator="parent" location="top">{{ $t('dashboardBoards.cards.nextSession.questNotes') }}</v-tooltip>
                </button>
              </div>
              <div v-if="notes === q.key" class="run-quest__notes">
                <SharedEntityLink v-if="q.cluster?.quest_id" :id="q.cluster.quest_id" pill type="Quest" :name="q.cluster.quest_name ?? ''" />
                <SharedFormattedText v-if="q.cluster?.notes" :text="q.cluster.notes" />
              </div>
            </div>
            <div v-for="b in q.beats" :key="b.id" class="run-slot"><RunRow v-bind="rowOf(b)" @open="openScene(b.id)" @played="markPlayed(b)" /></div>
          </template>
        </div>
        <!-- In order: drag to another spot or another part -->
        <draggable v-else :model-value="parts[g]" item-key="id" group="run-sheet" :animation="160" :delay="180" :delay-on-touch-only="true" :force-fallback="true" :fallback-on-body="true" :fallback-tolerance="6" ghost-class="run-ghost" drag-class="run-drag" :data-part="g" :class="[`run-list--${g}`, { 'run-list--none': !parts[g].length }]" :data-none="$t('dashboardBoards.cards.nextSession.emptyGroup')" @change="dropped(g, $event)">
          <template #item="{ element: b }: { element: StoryBeat }">
            <RunPlace v-if="g === 'place'" :beat="b" @open="openScene(b.id)" />
            <div v-else class="run-slot"><RunRow v-bind="rowOf(b)" @open="openScene(b.id)" @played="markPlayed(b)" /></div>
          </template>
        </draggable>
      </template>
    </div>
    <div v-else class="text-body-medium text-medium-emphasis">
      {{ $t('dashboardBoards.cards.nextSession.empty') }}
      <v-btn variant="text" size="small" color="primary" to="/story">{{ $t('dashboardBoards.toStory') }}</v-btn>
    </div>

    <div v-if="card.full" class="d-flex ga-2 flex-wrap mt-4">
      <v-btn size="small" variant="text" prepend-icon="mdi-format-list-numbered" to="/story?tab=run">{{ $t('dashboardBoards.cards.nextSession.arrange') }}</v-btn>
      <v-btn size="small" variant="text" prepend-icon="mdi-notebook" to="/sessions">{{ $t('dashboardBoards.cards.nextSession.sessions') }}</v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import RunPlace from './RunPlace.vue'
import RunRow from './RunRow.vue'
import RunScene from './RunScene.vue'
import ClockDial from '~/components/story/ClockDial.vue'
import StoryClocks from '~/components/story/StoryClocks.vue'
import type { SessionRow } from '~/composables/useSessionPlan'
import { RUN_GROUP_LOOK } from '~/utils/runGroups'
import { TAB_COLORS } from '~~/types/dashboard'
import { runOf } from '~~/types/session-run'
import { RUN_GROUPS, colorCss, storylineColor, type RunGroup, type StoryBeat } from '~~/types/story'

/** The run sheet: what happens, what might, and where they may wander. A scene opens right here. */
const props = defineProps<{ sessions: SessionRow[], view?: unknown }>()
const emit = defineEmits<{ view: [view: string] }>()
const plan = useSessionPlan()
const story = useStoryBoardStore()
const card = useBoardCard()
const tone = useThemeTone()
const { t } = useI18n()

const VIEWS = [{ key: 'inOrder', icon: 'mdi-format-list-numbered' }, { key: 'byQuest', icon: 'mdi-script-text-outline' }] as const
type View = typeof VIEWS[number]['key']
const notes = ref<string | null>(null)
const view = ref<View>(props.view === 'byQuest' ? 'byQuest' : 'inOrder')
watch(() => props.view, (v) => {
  view.value = v === 'byQuest' ? 'byQuest' : 'inOrder'
})
function setView(v: View) {
  view.value = v
  emit('view', v)
}

const tray = computed(() => plan.tray.value.filter(b => b.status !== 'played'))
const groupOf = (b: StoryBeat) => plan.groups.value.find(g => g.beats.some(x => x.id === b.id))
/** A quest has its story's color; a second quest of the same story gets one of its own */
const colors = computed(() => {
  const out = new Map<string, string>()
  const spare = TAB_COLORS.map(c => tone(c))
  for (const g of plan.groups.value) {
    const line = story.storylines.find(l => l.id === g.cluster?.storyline_id)
    const own = line ? colorCss(storylineColor(line)) : null
    const used = new Set(out.values())
    out.set(g.key, !g.cluster ? 'color-mix(in srgb, rgb(var(--v-theme-on-surface)) 60%, rgb(var(--v-theme-surface)))' : own && !used.has(own) ? own : spare.find(c => !used.has(c)) ?? spare[0]!)
  }
  return out
})
const colorOf = (key?: string) => colors.value.get(key ?? '') ?? tone(TAB_COLORS[0])

const { parts, numbers, colorOf: partColor, drop } = useRunGroups()
// While something is dragged every part is a place to drop it, so empty ones stay in the view by order
const shownParts = computed(() => RUN_GROUPS.filter(g => parts.value[g].length || view.value === 'inOrder'))
const rowOf = (b: StoryBeat) => ({ beat: b, number: numbers.value.get(b.id), color: colorOf(groupOf(b)?.key), next: b.id === plan.upNext.value?.id })
const questsOf = (g: RunGroup) => plan.groups.value.map(q => ({ ...q, beats: q.beats.filter(b => parts.value[g].includes(b)) })).filter(q => q.beats.length)
function dropped(g: RunGroup, e: { added?: { element: StoryBeat, newIndex: number }, moved?: { element: StoryBeat, newIndex: number } }) {
  const change = e.added ?? e.moved
  if (!change) return
  const list = parts.value[g].filter(b => b.id !== change.element.id)
  list.splice(change.newIndex, 0, change.element)
  drop(g, list, change.element)
}
/** The headings stay in sight: click one to go there */
const root = ref<HTMLElement | null>(null)
function jump(g: RunGroup) {
  const box = root.value?.querySelector<HTMLElement>('.run-parts')
  const list = box?.querySelector<HTMLElement>(`[data-part="${g}"]`)
  if (!box || !list || card.full) return
  box.scrollBy({ top: list.getBoundingClientRect().top - box.getBoundingClientRect().top - 34 * (shownParts.value.indexOf(g) + 1), behavior: 'smooth' })
}

const openId = ref<number | null>(typeof card.focus === 'number' ? card.focus : null)
const scene = computed(() => tray.value.find(b => b.id === openId.value) ?? null)
// The arrows go through what's listed, top to bottom
const around = computed(() => RUN_GROUPS.flatMap(g => parts.value[g]))
const at = computed(() => (scene.value ? around.value.indexOf(scene.value) : -1))
function openScene(id: number) {
  openId.value = id
}

/** Played: logged to the session it's for (or to the next one written down) and out of the tray. Undo puts it back where it was. */
const lastPlayed = ref<{ id: number, title: string, status: StoryBeat['status'], played_session_id: number | null, trayIds: number[] } | null>(null)
async function markPlayed(b: StoryBeat) {
  lastPlayed.value = { id: b.id, title: b.title, status: b.status, played_session_id: b.played_session_id, trayIds: plan.tray.value.map(x => x.id) }
  await story.updateBeat(b.id, run.value?.session ? { played_session_id: run.value.session.id } : { status: 'played', in_tray: false })
}
async function undoPlayed() {
  const l = lastPlayed.value
  if (!l) return
  lastPlayed.value = null
  await story.updateBeat(l.id, { status: l.status, played_session_id: l.played_session_id, in_tray: true })
  await story.saveOrder({ tray: l.trayIds })
}

const run = computed(() => runOf(props.sessions))
const runLabel = computed(() => (run.value?.number ? t('dashboardBoards.cards.nextSession.upcoming', { n: run.value.number }) : ''))
</script>

<style scoped>
.run {
  container-type: inline-size;
}
.run--card {
  display: flex;
  flex-direction: column;
  height: 100%;
}
/* The scene has the card to itself and scrolls inside it */
.run-open {
  height: 100%;
  padding-right: 8px;
  overflow: hidden auto;
}
.run--card .run-parts {
  flex: 1;
  min-height: 0;
  margin-right: -8px;
  padding-right: 8px;
  overflow-y: auto;
}
.run-part {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 34px;
  padding: 0 8px;
  font-size: 0.875rem;
  color: var(--part);
  background: rgb(var(--v-theme-surface));
}
.run--card .run-part {
  position: sticky;
  top: var(--above);
  bottom: var(--below);
  z-index: 4;
}
.run-part small {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
.run-slot {
  display: flex;
  align-items: center;
  min-height: 58px;
  padding: 3px 0;
}
.run-list--main,
.run-list--maybe {
  padding-bottom: 6px;
}
.run-list--place {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(142px, 1fr));
  gap: 8px;
  padding: 4px 0 8px;
}
.run-list--none {
  display: block;
  min-height: 34px;
}
.run-list--none:empty::after {
  display: block;
  padding: 0 8px;
  content: attr(data-none);
  font-size: 0.75rem;
  opacity: 0.45;
}
/* Follows the pointer */
.run-drag {
  z-index: 3000;
  border-radius: 11px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}
.run-ghost {
  opacity: 0.35;
}
/* Room for two columns: the maybes and the places stand beside what happens */
@container (min-width: 680px) {
  .run-parts {
    display: grid;
    grid-template-rows: auto auto auto 1fr;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    column-gap: 20px;
  }
  .run--card .run-part {
    position: static;
  }
  .run-part--main,
  .run-list--main {
    grid-column: 1;
  }
  .run-part--maybe,
  .run-list--maybe,
  .run-part--place,
  .run-list--place {
    grid-column: 2;
  }
  .run-part--main,
  .run-part--maybe {
    grid-row: 1;
  }
  .run-list--main {
    grid-row: 2 / -1;
  }
  .run-list--maybe {
    grid-row: 2;
  }
  .run-part--place {
    grid-row: 3;
  }
  .run-list--place {
    grid-row: 4;
    align-content: start;
  }
}
.run-head {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  height: 30px;
  margin-bottom: 6px;
  font-size: 0.8125rem;
}
.run-head__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.7;
}
.run-head__switch {
  display: flex;
  border-radius: 9px;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.run-head__switch button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 28px;
  border-radius: 9px;
  opacity: 0.6;
}
.run-head__switch button:hover {
  opacity: 1;
}
.run-head__switch .on {
  opacity: 1;
  background: rgba(var(--v-theme-on-surface), 0.14);
}
.run-head__go {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 12px;
  border-radius: 14px;
  font-size: 0.75rem;
  font-weight: 700;
  text-decoration: none;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.run-clocks {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 4px 14px;
  padding: 2px 0 6px;
}
.run-clock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  font-weight: 600;
}
.run-played {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  height: 28px;
  margin-bottom: 4px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 0.75rem;
  color: rgb(var(--v-theme-success));
  background: rgba(var(--v-theme-success), 0.12);
}
.run-played span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.run-played button {
  font-weight: 700;
}
.run-quest {
  width: 100%;
}
.run-quest__head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 4px 0 8px;
  color: var(--quest);
}
.run-quest__head b {
  overflow: hidden;
  font-size: 0.875rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.run-quest__head button {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 30px;
  margin-left: auto;
  border-radius: 8px;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.run-quest__head button:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.run-quest__notes {
  margin: 0 0 12px;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 0.875rem;
  background: color-mix(in srgb, var(--quest) 9%, transparent);
}
@container (max-width: 250px) {
  .run-head__go span {
    display: none;
  }
}
</style>
