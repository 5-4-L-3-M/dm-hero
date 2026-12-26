<template>
  <div class="sheet">
    <!-- Where they are, how far along, and which session it's written down under -->
    <div class="bar">
      <button v-if="partyLocation" type="button" class="bare bar__place" @click="openEntry('Location', partyLocation.id, partyLocation.name)">
        <img v-if="partyImage" :src="`/uploads/${partyImage}`" alt="" />
        <span><small>{{ $t('story.run.partyIn') }}</small><b>{{ partyLocation.name }}</b></span>
      </button>
      <div v-if="left || playedHere.length" class="bar__done">
        <small>{{ $t('story.run.progress', { left, played: playedHere.length }) }}</small>
        <span class="bar__line"><i :style="{ width: `${(playedHere.length / (left + playedHere.length)) * 100}%` }" /></span>
      </div>
      <v-spacer />
      <v-btn variant="tonal" rounded="pill" class="text-none" prepend-icon="mdi-book-open-page-variant" append-icon="mdi-chevron-down">
        <span class="bar__session">{{ sessionName }}</span>
        <v-menu activator="parent" location="bottom end" max-height="360">
          <v-list density="compact">
            <v-list-subheader>{{ $t('story.run.pickSession') }}</v-list-subheader>
            <v-list-item v-for="o in sessionOptions" :key="String(o.value)" :title="o.title" :active="o.value === sessionId" @click="sessionId = o.value" />
          </v-list>
        </v-menu>
      </v-btn>
      <v-btn icon="mdi-timer-plus-outline" variant="text" :aria-label="$t('story.run.timer')" @click="clocksRef?.openAdd()"><v-icon>mdi-timer-plus-outline</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.run.timer') }}</v-tooltip></v-btn>
      <v-btn v-if="store.clearedClocks.length && !store.liveClocks.length" icon="mdi-history" variant="text" :aria-label="$t('story.run.oldTimers', { n: store.clearedClocks.length })" @click="oldTimers = !oldTimers"><v-icon>mdi-history</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.run.oldTimers', { n: store.clearedClocks.length }) }}</v-tooltip></v-btn>
      <v-btn color="primary" variant="flat" class="text-none" prepend-icon="mdi-flag-checkered" :disabled="!store.tray.length" @click="wrapOpen = true">{{ $t('story.wrap.open') }}</v-btn>
    </div>
    <StoryClocks v-show="store.liveClocks.length || oldTimers" ref="clocksRef" class="mt-4" />

    <div v-if="!store.tray.length" class="text-center py-12 text-medium-emphasis">
      <v-icon size="56" class="mb-2">mdi-calendar-blank</v-icon>
      <div class="text-title-medium mb-1">{{ $t('story.run.emptyTitle') }}</div>
      <div class="text-body-medium">{{ $t('story.run.emptyText') }}</div>
    </div>

    <!-- What happens, the maybes, the places: drag to another spot or another part. A click opens the scene beside it. -->
    <section v-for="g in store.tray.length ? RUN_GROUPS : []" :key="g">
      <h2 :style="{ '--part': groupTone(g) }"><v-icon size="22">{{ RUN_GROUP_LOOK[g].icon }}</v-icon>{{ $t(`dashboardBoards.cards.nextSession.groups.${g}`) }}<small>{{ parts[g].length }}</small></h2>
      <draggable
        :model-value="parts[g]"
        item-key="id"
        group="run-page"
        :animation="160"
        :delay="180"
        :delay-on-touch-only="true"
        :force-fallback="true"
        :fallback-on-body="true"
        :fallback-tolerance="6"
        :direction="g === 'place' ? 'horizontal' : 'vertical'"
        ghost-class="sheet__ghost"
        :class="[g === 'place' ? 'places' : 'rows', { none: !parts[g].length }]"
        :data-none="$t('dashboardBoards.cards.nextSession.emptyGroup')"
        :style="{ '--half': Math.ceil(parts[g].length / 2) }"
        @change="dropped(g, $event)"
      >
        <template #item="{ element: b }: { element: StoryBeat }">
          <RunPlace v-if="g === 'place'" :beat="b" big @open="openId = b.id">
            <template #more><RunMore v-bind="moreOf(b)" @move="move(b, $event)" @timer="clocksRef?.openAdd(b.id)" @reputation="openRep(b)" @off="skip(b)" /></template>
          </RunPlace>
          <RunRow v-else :beat="b" :number="numbers.get(b.id)" :color="colorOf(groupOf(b)?.key)" :next="b.id === plan.upNext.value?.id" big :title="groupOf(b)?.cluster?.title" @open="openId = b.id" @played="markPlayed(b)">
            <template #extra>
              <span v-for="c in store.clocksOfBeat(b.id)" :key="c.id" class="sheet__clock">
                <ClockDial :size="c.clock_size" :filled="c.clock_filled" :color="c.clock_filled >= c.clock_size ? 'error' : 'warning'" :diameter="26" readonly />
                <v-tooltip activator="parent" location="top">{{ c.label }} · {{ c.clock_filled }} / {{ c.clock_size }}</v-tooltip>
              </span>
            </template>
            <template #more><RunMore v-bind="moreOf(b)" @move="move(b, $event)" @timer="clocksRef?.openAdd(b.id)" @reputation="openRep(b)" @off="skip(b)" /></template>
          </RunRow>
        </template>
      </draggable>
    </section>

    <!-- The scene that was clicked, in the side tab -->
    <SharedSidePage v-if="scene" :model-value="true" :title="lookOf(scene).title" icon="mdi-movie-open" @update:model-value="closeScene">
      <RunScene :beat="scene" :quest="groupOf(scene)?.cluster?.title" :color="colorOf(groupOf(scene)?.key)" :before="listed[at - 1]" :after="listed[at + 1]" alone class="px-3 pb-6" @go="openId = $event" @played="markPlayed(scene)" />
    </SharedSidePage>

    <!-- Played this session: nothing disappears for good, put it back with one click -->
    <div v-if="playedHere.length" class="mt-6">
      <v-btn variant="text" class="text-none ml-n2" :append-icon="showPlayed ? 'mdi-chevron-up' : 'mdi-chevron-down'" :aria-expanded="showPlayed" @click="showPlayed = !showPlayed">
        <v-icon start color="success">mdi-check-all</v-icon>{{ $t('story.run.playedTitle') }}<small class="ml-2 text-medium-emphasis">{{ playedHere.length }}</small>
      </v-btn>
      <div v-if="showPlayed" class="played">
        <div v-for="beat in playedHere" :key="beat.id">
          <StoryKind :kind="beat.kind" /><span>{{ lookOf(beat).title }}</span>
          <v-btn icon="mdi-restore" size="small" variant="text" :title="$t('story.run.restore')" :aria-label="$t('story.run.restore')" @click="restore(beat)" />
        </div>
      </div>
    </div>

    <RepLogDialog v-model="repOpen" :subjects="repFor" :reason="repReason" />

    <v-snackbar v-model="undoOpen" :timeout="8000" location="bottom">
      {{ undoText }}
      <template #actions>
        <v-btn color="primary" variant="text" @click="undo">{{ $t('story.run.undo') }}</v-btn>
      </template>
    </v-snackbar>
    <StorySessionWrap v-model="wrapOpen" @drifted="driftText = $event; driftOpen = true" />
    <v-snackbar v-model="driftOpen" :timeout="9000" location="bottom">
      <v-icon start>mdi-thermometer</v-icon>{{ $t('story.drift.moved') }} {{ driftText }}
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import RepLogDialog from '~/components/reputation/RepLogDialog.vue'
import ClockDial from './ClockDial.vue'
import StoryClocks from './StoryClocks.vue'
import StorySessionWrap from './StorySessionWrap.vue'
import type { RepSubjectType } from '~~/types/reputation'
import { RUN_GROUPS, type RunGroup, type StoryBeat } from '~~/types/story'
import RunMore from '~/components/dashboard/board/RunMore.vue'
import RunPlace from '~/components/dashboard/board/RunPlace.vue'
import RunRow from '~/components/dashboard/board/RunRow.vue'
import RunScene from '~/components/dashboard/board/RunScene.vue'
import { RUN_GROUP_LOOK } from '~/utils/runGroups'
import { runOf, type RunSession } from '~~/types/session-run'

/** The run sheet as a page: every scene with its picture, who is in it and its quest's color. Drag it into order, tick it off as it happens. */
const { t } = useI18n()
const store = useStoryBoardStore()
const plan = useSessionPlan()
const openEntry = useOpenEntry()
const { lookOf } = useSceneLook()
const { groupOf, colorOf } = useQuestColors()
const oldTimers = ref(false)
const showPlayed = ref(false)
const wrapOpen = ref(false)
const driftOpen = ref(false)
const driftText = ref('')
const clocksRef = ref<InstanceType<typeof StoryClocks> | null>(null)

const sessions = ref<(RunSession & { created_at: string })[]>([])
const sessionId = ref<number | null>(null)

onMounted(async () => {
  if (!store.campaignId) return
  sessions.value = await $fetch<typeof sessions.value>('/api/sessions', { query: { campaignId: store.campaignId } }).catch(() => [])
  sessionId.value = runOf(sessions.value)?.session?.id ?? null
})

const sessionOptions = computed(() => {
  const run = runOf(sessions.value)
  // Not written down yet: scenes wait and join it once it is
  const upcoming = run && !run.session && run.number ? [{ title: t('dashboardBoards.cards.nextSession.upcoming', { n: run.number }), value: null }] : []
  return [...upcoming, ...sessions.value.map(s => ({ title: s.session_number ? `#${s.session_number} ${s.title}` : s.title, value: s.id }))]
})
const partyImage = computed(() => store.entityById(store.settings.party_location_id ?? 0)?.image_url)
const sessionName = computed(() => sessionOptions.value.find(o => o.value === sessionId.value)?.title ?? t('story.run.noSession'))
const partyLocation = computed(() => store.locations.find(l => l.id === store.settings.party_location_id) ?? null)

// What happens, the maybes, the places: each in your order
const { parts, numbers, colorOf: groupTone, runGroupOf, drop } = useRunGroups()
const listed = computed(() => RUN_GROUPS.flatMap(g => parts.value[g]))
const left = computed(() => listed.value.filter(b => !b.skipped).length)
const moreOf = (beat: StoryBeat) => ({ beat, first: !neighbor(beat, -1), last: !neighbor(beat, 1), reputation: !!repSubjects(beat).length })
function dropped(g: RunGroup, e: { added?: { element: StoryBeat, newIndex: number }, moved?: { element: StoryBeat, newIndex: number } }) {
  const change = e.added ?? e.moved
  if (!change) return
  const list = parts.value[g].filter(b => b.id !== change.element.id)
  list.splice(change.newIndex, 0, change.element)
  drop(g, list, change.element)
}
function neighbor(beat: StoryBeat, dir: -1 | 1) {
  const part = parts.value[runGroupOf(beat)]
  return part[part.indexOf(beat) + dir]
}

const openId = ref<number | null>(null)
const scene = computed(() => listed.value.find(b => b.id === openId.value) ?? null)
const at = computed(() => (scene.value ? listed.value.indexOf(scene.value) : -1))
function closeScene(on: boolean) {
  if (!on) openId.value = null
}

// Reputation nudges for the people / factions / places in a beat
const repOpen = ref(false)
const repFor = ref<Array<{ id: number, name: string, type: RepSubjectType }>>([])
const repReason = ref('')
function repSubjects(beat: StoryBeat) {
  const list = beat.entities.filter(e => ['NPC', 'Faction', 'Location'].includes(e.type)).map(e => ({ id: e.id, name: e.name, type: e.type as RepSubjectType }))
  if (beat.location_id && beat.location_name && !list.some(x => x.id === beat.location_id)) list.push({ id: beat.location_id, name: beat.location_name, type: 'Location' })
  return list
}
function openRep(beat: StoryBeat) {
  repFor.value = repSubjects(beat)
  repReason.value = beat.title
  repOpen.value = true
}

// What the last Played / Skip changed, so Undo can put it back exactly
interface Snapshot { id: number, status: StoryBeat['status'], played_session_id: number | null, trayIds: number[] }
const last = ref<Snapshot | null>(null)
const undoOpen = ref(false)
const undoText = ref('')

function remember(beat: StoryBeat, text: string) {
  last.value = { id: beat.id, status: beat.status, played_session_id: beat.played_session_id, trayIds: store.tray.map(b => b.id) }
  undoText.value = text
  undoOpen.value = true
}

async function markPlayed(beat: StoryBeat) {
  remember(beat, t('story.run.markedPlayed', { title: beat.title }))
  // Without a session to log to it still counts as played
  await store.updateBeat(beat.id, sessionId.value ? { played_session_id: sessionId.value } : { status: 'played', in_tray: false })
}

/** Move a beat one place up or down in its part of the run sheet */
async function move(beat: StoryBeat, dir: -1 | 1) {
  const ids = store.tray.map(b => b.id)
  const i = ids.indexOf(beat.id)
  const j = ids.indexOf(neighbor(beat, dir)?.id ?? -1)
  if (i < 0 || j < 0) return
  ;[ids[i], ids[j]] = [ids[j]!, ids[i]!]
  await store.saveOrder({ tray: ids })
}

async function skip(beat: StoryBeat) {
  remember(beat, t('story.run.skipped', { title: beat.title }))
  await store.updateBeat(beat.id, { in_tray: false })
}

async function undo() {
  const s = last.value
  undoOpen.value = false
  if (!s) return
  last.value = null
  await store.updateBeat(s.id, { status: s.status, played_session_id: s.played_session_id, in_tray: true })
  // Back to the same spot in the list
  await store.saveOrder({ tray: s.trayIds })
}

/** Beats logged to the chosen session that can go back; without one, those played since the last was written down */
const playedHere = computed(() => {
  const since = sessions.value.reduce((max, x) => (x.created_at > max ? x.created_at : max), '')
  return store.beats.filter(b => b.status === 'played' && (sessionId.value ? b.played_session_id === sessionId.value : !b.played_session_id && (b.updated_at ?? '') > since))
})

async function restore(beat: StoryBeat) {
  await store.updateBeat(beat.id, { status: 'ready', played_session_id: null, in_tray: true })
}
</script>

<style scoped>
.sheet {
  max-width: 1500px;
  container-type: inline-size;
}
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 20px;
  min-height: 74px;
  padding: 10px 14px;
  background: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 5%, rgb(var(--v-theme-background)));
  border-radius: 16px;
}
.bar .v-spacer {
  margin-left: -20px;
}
.bar__place {
  display: flex;
  align-items: center;
  gap: 14px;
  text-align: left;
}
.bar__place img {
  width: 92px;
  height: 52px;
  object-fit: cover;
  border-radius: 10px;
}
.bar small {
  display: block;
  font-size: 13px;
  opacity: 0.7;
}
.bar__place b {
  font-size: 17px;
}
.bar__done {
  flex: 0 1 230px;
}
.bar__line {
  display: block;
  height: 8px;
  margin-top: 6px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 4px;
}
.bar__line i {
  display: block;
  height: 100%;
  background: rgb(var(--v-theme-success));
  border-radius: 4px;
}
.bar__session {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
}
h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 26px 0 14px;
  font-size: 19px;
  color: var(--part);
}
h2 small {
  font-size: 14px;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
.rows {
  display: grid;
  align-items: start;
  gap: 8px 10px;
}
.places {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}
.none:empty::after {
  padding: 6px 2px;
  content: attr(data-none);
  font-size: 14px;
  opacity: 0.5;
}
.played {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 2px 20px;
  margin-top: 6px;
}
.played > div {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: 14px;
}
.played > div > span:nth-child(2) {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sheet__ghost {
  opacity: 0.35;
}
.sheet__clock {
  display: inline-flex;
}
/* Room for two columns: read down the first, then the second */
@container (min-width: 900px) {
  .rows {
    grid-template-rows: repeat(var(--half), auto);
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-auto-flow: column;
  }
}
</style>
