<template>
  <div class="run-sheet mx-auto">
    <v-card variant="tonal" class="pa-3 mb-4">
      <div class="d-flex flex-wrap align-center ga-3">
        <div class="d-flex align-center">
          <v-icon class="mr-2" color="primary">mdi-account-group</v-icon>
          <span class="text-body-medium">
            {{ $t('story.party.label') }}:
            <strong v-if="partyLocation"><SharedEntityLink :id="partyLocation.id" type="Location" :name="partyLocation.name" /></strong>
            <span v-else class="text-medium-emphasis">{{ $t('story.party.unknown') }}</span>
          </span>
        </div>
        <span v-if="store.tray.length || playedHere.length" class="text-body-medium text-medium-emphasis">
          {{ $t('story.run.progress', { left: store.tray.filter(b => !b.skipped).length, played: playedHere.length }) }}
        </span>
        <v-spacer />
        <v-select
          v-model="sessionId"
          :items="sessionOptions"
          :label="$t('story.run.logTo')"
          prepend-inner-icon="mdi-book-open-page-variant"
          variant="outlined"
          density="compact"
          clearable
          hide-details
          class="session-field"
        />
        <v-btn variant="tonal" color="primary" prepend-icon="mdi-flag-checkered" :disabled="!store.tray.length" @click="wrapOpen = true">{{ $t('story.wrap.open') }}</v-btn>
      </div>
    </v-card>

    <!-- Scene / session timers: no faction needed -->
    <v-card variant="outlined" class="pa-3 mb-4">
      <StoryClocks ref="clocksRef" />
    </v-card>

    <div v-if="!store.tray.length" class="text-center py-12 text-medium-emphasis">
      <v-icon size="56" class="mb-2">mdi-calendar-blank</v-icon>
      <div class="text-title-medium mb-1">{{ $t('story.run.emptyTitle') }}</div>
      <div class="text-body-medium">{{ $t('story.run.emptyText') }}</div>
    </div>

    <!-- Your tray, in your order. Each beat is a short row; open one to read it all. -->
    <div v-if="store.tray.length" class="d-flex justify-end mb-1">
      <v-btn variant="text" size="small" :prepend-icon="allOpen ? 'mdi-unfold-less-horizontal' : 'mdi-unfold-more-horizontal'" @click="setAll(!allOpen)">
        {{ allOpen ? $t('story.tray.foldAll') : $t('story.tray.openAll') }}
      </v-btn>
    </div>
    <template v-for="(beat, i) in listed" :key="beat.id">
      <h3 v-if="runGroupOf(beat) !== (listed[i - 1] && runGroupOf(listed[i - 1]!))" class="run-group" :style="{ color: groupTone(runGroupOf(beat)) }">
        <v-icon size="20">{{ RUN_GROUP_LOOK[runGroupOf(beat)].icon }}</v-icon>{{ $t(`dashboardBoards.cards.nextSession.groups.${runGroupOf(beat)}`) }}
      </h3>
      <!-- Short row: click to open the full card -->
      <div
        v-if="!isOpen(beat.id)"
        class="run-row"
        :class="{ 'run-row--next': beat.id === plan.upNext.value?.id, 'run-row--skipped': beat.skipped }"
        :style="{ '--group-color': colorCss(beatColor(beat)) }"
        role="button"
        tabindex="0"
        @click="toggleOpen(beat.id)"
        @keydown.enter="toggleOpen(beat.id)"
      >
        <span class="run-row__num">{{ numbers.get(beat.id) }}</span>
        <v-icon size="small" class="run-row__icon">{{ BEAT_KIND_ICONS[beat.kind] }}</v-icon>
        <span class="run-row__title">{{ beat.title }}</span>
        <v-chip v-if="runGroupOf(beat) === 'maybe' && beat.run_if" size="x-small" variant="tonal" :style="{ color: groupTone('maybe') }">{{ beat.run_if }}</v-chip>
        <v-chip v-if="beat.skipped" size="x-small" variant="outlined">{{ $t('story.run.skippedTag') }}</v-chip>
        <span class="run-row__who">{{ [clusterName(beat), whoOf(beat)].filter(Boolean).join(' · ') }}</span>
        <span v-for="c in store.clocksOfBeat(beat.id)" :key="c.id" class="run-row__clock">
          <ClockDial :size="c.clock_size" :filled="c.clock_filled" :color="c.clock_filled >= c.clock_size ? 'error' : 'warning'" :diameter="20" readonly />
          <v-tooltip activator="parent" location="top">{{ c.label }} · {{ c.clock_filled }} / {{ c.clock_size }}</v-tooltip>
        </span>
        <!-- Put it where it happens in the session -->
        <v-btn icon variant="text" size="x-small" :disabled="!neighbor(beat, -1)" @click.stop="move(beat, -1)">
          <v-icon>mdi-arrow-up</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t('story.run.moveUp') }}</v-tooltip>
        </v-btn>
        <v-btn icon variant="text" size="x-small" :disabled="!neighbor(beat, 1)" @click.stop="move(beat, 1)">
          <v-icon>mdi-arrow-down</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t('story.run.moveDown') }}</v-tooltip>
        </v-btn>
        <RunMove :beat="beat" />
        <v-btn icon variant="text" size="small" @click.stop="store.setSkipped(beat, !beat.skipped)">
          <v-icon>{{ beat.skipped ? 'mdi-restore' : 'mdi-debug-step-over' }}</v-icon>
          <v-tooltip activator="parent" location="top">{{ beat.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow') }}</v-tooltip>
        </v-btn>
        <v-btn icon variant="text" size="small" color="success" @click.stop="markPlayed(beat)">
          <v-icon>mdi-check</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t('story.run.played') }}</v-tooltip>
        </v-btn>
        <v-icon size="small" class="run-row__chevron">mdi-chevron-down</v-icon>
      </div>

      <!-- Full card -->
      <v-card v-else class="mb-2 run-beat" :style="{ '--beat-color': colorCss(beatColor(beat)) }" variant="outlined">
        <div class="pa-3">
          <div class="d-flex align-center ga-2 mb-1">
            <span v-if="numbers.has(beat.id)" class="run-num">{{ numbers.get(beat.id) }}</span>
            <v-icon size="small">{{ BEAT_KIND_ICONS[beat.kind] }}</v-icon>
            <span class="text-title-medium font-weight-bold run-title cursor-pointer" @click="toggleOpen(beat.id)">{{ beat.title }}</span>
            <v-spacer />
            <div class="run-actions">
              <v-btn color="success" variant="tonal" size="small" prepend-icon="mdi-check" @click="markPlayed(beat)">{{ $t('story.run.played') }}</v-btn>
              <v-btn icon variant="text" size="small" @click.stop="store.setSkipped(beat, !beat.skipped)">
                <v-icon>{{ beat.skipped ? 'mdi-restore' : 'mdi-debug-step-over' }}</v-icon>
                <v-tooltip activator="parent" location="top">{{ beat.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow') }}</v-tooltip>
              </v-btn>
              <v-btn icon variant="text" size="small" @click="skip(beat)">
                <v-icon>mdi-calendar-remove</v-icon>
                <v-tooltip activator="parent" location="top">{{ $t('story.run.skip') }}</v-tooltip>
              </v-btn>
              <v-btn icon variant="text" size="small" @click="clocksRef?.openAdd(beat.id)">
                <v-icon>mdi-timer-plus-outline</v-icon>
                <v-tooltip activator="parent" location="top">{{ $t('story.clocks.addForBeat') }}</v-tooltip>
              </v-btn>
              <v-btn v-if="repSubjects(beat).length" icon variant="text" size="small" @click="openRep(beat)">
                <v-icon>mdi-scale-balance</v-icon>
                <v-tooltip activator="parent" location="top">{{ $t('reputation.short') }}</v-tooltip>
              </v-btn>
              <v-btn icon variant="text" size="small" @click="toggleOpen(beat.id)">
                <v-icon>mdi-chevron-up</v-icon>
              </v-btn>
            </div>
          </div>
          <div v-if="clusterName(beat)" class="text-body-small text-medium-emphasis mb-1 run-cluster">{{ clusterName(beat) }}</div>
          <div v-if="store.clocksOfBeat(beat.id).length" class="run-clocks mb-2">
            <StoryClockTile v-for="c in store.clocksOfBeat(beat.id)" :key="c.id" :clock="c" dense :show-beat="false" @edit="clocksRef?.openEdit($event)" />
          </div>
          <SharedFormattedText v-if="beat.body" :text="beat.body" class="text-body-medium run-body mb-2" />
          <div v-if="beat.entities.some(e => e.type === 'NPC')" class="run-people mb-2">
            <SharedPersonCard v-for="e in beat.entities.filter(e => e.type === 'NPC')" :id="e.id" :key="e.id" :name="e.name" :image="store.entities.find(x => x.id === e.id)?.image_url" />
          </div>
          <div v-if="beat.location_name || beat.entities.length" class="d-flex flex-wrap ga-1">
            <v-chip v-if="beat.location_name" size="small" variant="tonal" :color="kindColor('location')">
              <v-icon start size="small">mdi-map-marker</v-icon>
              <SharedEntityLink :id="beat.location_id" type="Location" :name="beat.location_name" />
            </v-chip>
            <v-chip v-for="e in beat.entities.filter(e => e.type !== 'NPC')" :key="e.id" size="small" variant="tonal">
              <v-icon start size="small">{{ iconFor(e.type) }}</v-icon>
              <SharedEntityLink :id="e.id" :type="e.type" :name="e.name" />
            </v-chip>
          </div>
        </div>
      </v-card>
    </template>

    <!-- Played this session: nothing disappears for good, put it back with one click -->
    <div v-if="playedHere.length" class="mt-6">
      <div class="d-flex align-center mb-2">
        <v-icon class="mr-2" color="success">mdi-check-all</v-icon>
        <span class="text-title-small font-weight-bold">{{ $t('story.run.playedTitle') }}</span>
        <v-chip size="x-small" class="ml-2">{{ playedHere.length }}</v-chip>
      </div>
      <v-card v-for="beat in playedHere" :key="beat.id" variant="tonal" class="mb-2 played-beat">
        <div class="d-flex align-center pa-2 ga-2">
          <v-icon size="small">{{ BEAT_KIND_ICONS[beat.kind] }}</v-icon>
          <span class="flex-grow-1 text-body-medium">{{ beat.title }}</span>
          <v-btn size="small" variant="text" prepend-icon="mdi-restore" @click="restore(beat)">{{ $t('story.run.restore') }}</v-btn>
        </div>
      </v-card>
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
import { kindColor } from '~/utils/entityColors'
import RepLogDialog from '~/components/reputation/RepLogDialog.vue'
import ClockDial from './ClockDial.vue'
import StoryClocks from './StoryClocks.vue'
import StorySessionWrap from './StorySessionWrap.vue'
import StoryClockTile from './StoryClockTile.vue'
import type { RepSubjectType } from '~~/types/reputation'
import { BEAT_KIND_ICONS, clusterColor, colorCss, NO_COLOR, RUN_GROUPS, type StoryBeat } from '~~/types/story'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { toPreviewType } from '~/stores/entityTabs'
import RunMove from '~/components/dashboard/board/RunMove.vue'
import { RUN_GROUP_LOOK } from '~/utils/runGroups'
import { runOf, type RunSession } from '~~/types/session-run'

/** The next-session tray as a clean run sheet: read it at the table, tick beats off as they happen. */
const { t } = useI18n()
const store = useStoryBoardStore()
const plan = useSessionPlan()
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
const partyLocation = computed(() => store.locations.find(l => l.id === store.settings.party_location_id) ?? null)

// What happens, the maybes, the places: each in your order
const { parts, numbers, colorOf: groupTone, runGroupOf } = useRunGroups()
const listed = computed(() => RUN_GROUPS.flatMap(g => parts.value[g]))
function neighbor(beat: StoryBeat, dir: -1 | 1) {
  const part = parts.value[runGroupOf(beat)]
  return part[part.indexOf(beat) + dir]
}
const clusterOf = (beat: StoryBeat) => (beat.cluster_id ? store.clusters.find(c => c.id === beat.cluster_id) ?? null : null)
const clusterName = (beat: StoryBeat) => clusterOf(beat)?.title ?? ''
const beatColor = (beat: StoryBeat) => {
  const c = clusterOf(beat)
  return c ? clusterColor(c, 'storyline', store.storylines) : NO_COLOR
}

// Which beats are open (remembered per campaign); the order is always your tray order
const opened = useStoryPref<number[]>('runOpen', [])
const isOpen = (id: number) => opened.value.includes(id)
function toggleOpen(id: number) {
  opened.value = isOpen(id) ? opened.value.filter(x => x !== id) : [...opened.value, id]
}
const allOpen = computed(() => store.tray.length > 0 && store.tray.every(b => isOpen(b.id)))
function setAll(open: boolean) {
  opened.value = open ? store.tray.map(b => b.id) : []
}
/** "Foxglove & Fennel · Rosalind, Wisp" for the short rows */
function whoOf(beat: StoryBeat) {
  const people = beat.entities.filter(e => e.type === 'NPC').map(e => e.name.split(' ')[0])
  const shown = people.slice(0, 3).join(', ') + (people.length > 3 ? ` +${people.length - 3}` : '')
  return shown
}
function iconFor(type: string) {
  const p = toPreviewType(type)
  return p ? ENTITY_PREVIEW_CONFIG[p].icon : 'mdi-link'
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
.run-group {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 18px 0 8px;
  font-size: 1rem;
}
.run-people {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  align-items: start;
  gap: 8px;
}
.run-sheet {
  max-width: 900px;
}
.run-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 6px 2px 10px;
  margin-bottom: 2px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--group-color) 45%, transparent);
  background: color-mix(in srgb, var(--group-color) 9%, transparent);
  cursor: pointer;
}
.run-row:hover,
.run-row:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.08);
  outline: none;
}
.run-row--next {
  background: rgba(var(--v-theme-primary), 0.12);
}
.run-row--skipped {
  opacity: 0.5;
}
.run-row__num {
  min-width: 1.8em;
  text-align: right;
  font-weight: 700;
  opacity: 0.45;
}
.run-row__icon,
.run-row__chevron {
  opacity: 0.6;
}
.run-row__title {
  font-weight: 600;
  min-width: 0;
  max-width: 60%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.run-row__who {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.85rem;
  opacity: 0.6;
}
.run-row__clock {
  display: inline-flex;
  flex-shrink: 0;
}
.run-clocks {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 6px;
  margin-left: calc(1.8em + 30px);
}
.run-beat {
  background: color-mix(in srgb, var(--beat-color) 7%, rgb(var(--v-theme-surface)));
}
.run-num {
  font-weight: 700;
  opacity: 0.45;
  min-width: 1.8em;
  text-align: right;
}
.run-title {
  min-width: 0;
}
.run-cluster {
  margin-left: calc(1.8em + 30px);
}
.run-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.run-body {
  line-height: 1.55;
  max-width: 72ch;
}
.session-field {
  max-width: 300px;
  min-width: 220px;
}
.cursor-pointer {
  cursor: pointer;
}
</style>
