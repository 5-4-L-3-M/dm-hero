<template>
  <RunScene
    v-if="card.full && scene"
    :beat="scene"
    :quest="groupOf(scene)?.cluster?.title"
    :color="colorOf(groupOf(scene)?.key)"
    :before="tray[at - 1]"
    :after="tray[at + 1]"
    @back="openId = null"
    @go="openId = $event"
    @played="markPlayed(scene)"
  />
  <div v-else class="run" :class="{ 'run--card': !card.full }">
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

    <FitList v-if="rows.length" v-slot="{ item: r }" :items="rows" :row="heightOf" :key-of="r => r.key">
      <RunRow v-if="r.beat" :beat="r.beat" :number="r.number" :color="r.color" :next="r.beat.id === plan.upNext.value?.id" @open="openScene(r.beat.id)" @played="markPlayed(r.beat)" />
      <div v-else class="run-quest" :style="{ '--quest': r.color }">
        <div class="run-quest__head">
          <v-icon size="17">{{ r.group!.cluster ? 'mdi-script-text' : 'mdi-creation' }}</v-icon>
          <b>{{ r.group!.cluster?.title ?? $t('dashboardBoards.cards.nextSession.loose') }}</b>
          <small>{{ $t('dashboardBoards.cards.nextSession.scenes', { count: r.group!.beats.length }, r.group!.beats.length) }}</small>
          <button v-if="r.group!.cluster?.notes || r.group!.cluster?.quest_id" type="button" class="bare" :aria-label="$t('dashboardBoards.cards.nextSession.questNotes')" :aria-expanded="notes === r.key" @click="openNotes(r.key)">
            <v-icon size="18">{{ notes === r.key ? 'mdi-chevron-up' : 'mdi-text-box-outline' }}</v-icon>
            <v-tooltip activator="parent" location="top">{{ $t('dashboardBoards.cards.nextSession.questNotes') }}</v-tooltip>
          </button>
        </div>
        <div v-if="card.full && notes === r.key" class="run-quest__notes">
          <SharedEntityLink v-if="r.group!.cluster?.quest_id" :id="r.group!.cluster.quest_id" type="Quest" :name="r.group!.cluster.quest_name ?? ''" />
          <SharedFormattedText v-if="r.group!.cluster?.notes" :text="r.group!.cluster.notes" />
        </div>
      </div>
    </FitList>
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
import FitList from './FitList.vue'
import RunRow from './RunRow.vue'
import RunScene from './RunScene.vue'
import ClockDial from '~/components/story/ClockDial.vue'
import StoryClocks from '~/components/story/StoryClocks.vue'
import type { SessionRow } from '~/composables/useSessionPlan'
import { TAB_COLORS } from '~~/types/dashboard'
import { runOf } from '~~/types/session-run'
import { colorCss, storylineColor, type StoryBeat } from '~~/types/story'

/** The run sheet: what's lined up for the session, in the order it'll happen or by quest. */
const props = defineProps<{ sessions: SessionRow[], view?: unknown }>()
const emit = defineEmits<{ view: [view: string] }>()
const plan = useSessionPlan()
const story = useStoryBoardStore()
const card = useBoardCard()
const tone = useThemeTone()
const { t } = useI18n()

const VIEWS = [{ key: 'inOrder', icon: 'mdi-format-list-numbered' }, { key: 'byQuest', icon: 'mdi-script-text-outline' }] as const
type View = typeof VIEWS[number]['key']
// A quest's heading was clicked on the card: its notes are in the view by quest
const notes = ref<string | null>(typeof card.focus === 'string' ? card.focus : null)
const view = ref<View>(notes.value || props.view === 'byQuest' ? 'byQuest' : 'inOrder')
watch(() => props.view, (v) => {
  view.value = v === 'byQuest' ? 'byQuest' : 'inOrder'
})
function setView(v: View) {
  view.value = v
  emit('view', v)
}

const tray = computed(() => plan.tray.value.filter(b => b.status !== 'played'))
type Group = typeof plan.groups.value[number]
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

interface Row { key: string, beat: StoryBeat | null, group: Group | null, number: number, color: string }
const rows = computed<Row[]>(() => {
  const row = (b: StoryBeat): Row => ({ key: `b${b.id}`, beat: b, group: null, number: tray.value.indexOf(b) + 1, color: colorOf(groupOf(b)?.key) })
  if (view.value === 'inOrder') return tray.value.map(row)
  return plan.groups.value.flatMap(g => [{ key: g.key, beat: null, group: g, number: 0, color: colorOf(g.key) }, ...g.beats.map(row)])
})
const heightOf = (r: Row) => (r.beat ? 58 : 36)

const openId = ref<number | null>(typeof card.focus === 'number' ? card.focus : null)
const scene = computed(() => tray.value.find(b => b.id === openId.value) ?? null)
const at = computed(() => (scene.value ? tray.value.indexOf(scene.value) : -1))
function openScene(id: number) {
  if (card.full) openId.value = id
  else card.showAll(id)
}
function openNotes(key: string) {
  if (card.full) notes.value = notes.value === key ? null : key
  else card.showAll(key)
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
  height: 36px;
  padding: 0 4px 0 8px;
  color: var(--quest);
}
.run-quest__head b {
  overflow: hidden;
  font-size: 0.875rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.run-quest__head small {
  flex: 1 0 auto;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
.run-quest__head button {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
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
