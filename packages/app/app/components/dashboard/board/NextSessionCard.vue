<template>
  <!-- On the card: numbered lines, with who is in them -->
  <div v-if="!card.full" class="d-flex flex-column h-100 tn">
    <div v-if="run" class="tn-head">
      <span class="tn-head__title"><b>{{ runLabel }}</b><template v-if="run.session && !run.session.title.startsWith(runLabel)"> {{ run.session.title }}</template></span>
      <NuxtLink to="/tonight" class="tn-head__go"><v-icon size="15">mdi-weather-night</v-icon>{{ $t('nav.tonight') }}</NuxtLink>
    </div>
    <!-- Running timers stay in reach: click a slice to fill it -->
    <div v-if="story.liveClocks.length" class="tn-clocks">
      <span v-for="c in story.liveClocks" :key="c.id" class="tn-clock">
        <ClockDial :size="c.clock_size" :filled="c.clock_filled" :color="c.clock_filled >= c.clock_size ? 'error' : 'warning'" :diameter="26" @update:filled="story.updateClock(c.id, { clock_filled: $event })" />
        {{ c.label }}
      </span>
    </div>
    <div v-if="lastPlayed" class="tn-played">
      <v-icon size="15">mdi-check</v-icon><span>{{ t('dashboardBoards.cards.nextSession.markedPlayed', { title: lastPlayed.title }) }}</span>
      <button type="button" class="bare" @click="undoPlayed">{{ t('dashboardBoards.cards.nextSession.undo') }}</button>
    </div>
    <FitList v-if="tray.length" v-slot="{ item: b, index: i }" :items="tray" :row="36" :key-of="b => b.id">
      <div class="tn-row" :class="{ 'tn-row--next': b.id === plan.upNext.value?.id, 'tn-row--skipped': b.skipped }">
        <button type="button" class="bare tn-row__open" @click="card.showAll(b.id)">
          <span class="tn-row__n">{{ i + 1 }}</span>
          <span class="tn-row__title">{{ b.title }}</span>
          <span class="tn-row__faces">
            <img v-for="e in facesOf(b)" :key="e.id" :src="`/uploads/${e.image}`" :alt="e.name" :title="e.name" loading="lazy" />
          </span>
        </button>
        <span class="tn-row__do">
          <button type="button" class="bare" :aria-label="b.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow')" @click="story.setSkipped(b, !b.skipped)">
            <v-icon size="18">{{ b.skipped ? 'mdi-restore' : 'mdi-debug-step-over' }}</v-icon>
            <v-tooltip activator="parent" location="top">{{ b.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow') }}</v-tooltip>
          </button>
          <button type="button" class="bare tn-row__check" :aria-label="$t('dashboardBoards.cards.nextSession.markPlayed')" @click="markPlayed(b)">
            <v-icon size="18">mdi-check</v-icon>
            <v-tooltip activator="parent" location="top">{{ $t('dashboardBoards.cards.nextSession.markPlayed') }}</v-tooltip>
          </button>
        </span>
      </div>
    </FitList>
    <div v-else class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.nextSession.empty') }}</div>
  </div>

  <!-- In the side panel: everything, open any scene to read it -->
  <div v-else class="d-flex flex-column ga-3">
    <div v-if="run">
      <div class="text-title-medium font-weight-bold">
        {{ runLabel }}<template v-if="run.session && !run.session.title.startsWith(runLabel)"> · {{ run.session.title }}</template>
      </div>
      <div v-if="run.session?.date" class="text-body-small text-medium-emphasis">{{ formatDate(run.session.date) }}</div>
    </div>

    <v-alert v-if="lastPlayed" density="compact" variant="tonal" color="success" class="py-1">
      <div class="d-flex align-center ga-2">
        <span class="text-body-small">{{ t('dashboardBoards.cards.nextSession.markedPlayed', { title: lastPlayed.title }) }}</span>
        <v-spacer />
        <v-btn size="x-small" variant="text" @click="undoPlayed">{{ t('dashboardBoards.cards.nextSession.undo') }}</v-btn>
      </div>
    </v-alert>

    <!-- Scene / session timers: tick them right here -->
    <StoryClocks dense />

    <!-- The session in order: numbered, next one up highlighted, open any for the details -->
    <div v-if="tray.length" class="flow">
      <div v-for="(b, i) in tray" :id="`flow-${b.id}`" :key="b.id" class="flow-item" :class="{ 'flow-item--next': b.id === plan.upNext.value?.id, 'flow-item--skipped': b.skipped }">
        <div class="flow-row" role="button" tabindex="0" @click="toggle(b.id)" @keydown.enter="toggle(b.id)">
          <span class="flow-num">{{ i + 1 }}</span>
          <div class="flow-main">
            <div class="flow-title">
              <span v-if="b.skipped" class="flow-next flow-next--skipped">{{ $t('story.run.skippedTag') }}</span>
              <span v-else-if="b.id === plan.upNext.value?.id" class="flow-next">{{ $t('dashboardBoards.cards.nextSession.upNext') }}</span>{{ b.title }}
            </div>
            <div v-if="subline(b)" class="flow-sub">{{ subline(b) }}</div>
          </div>
          <div class="flow-actions">
            <v-btn icon variant="text" size="small" density="comfortable" :aria-label="b.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow')" @click.stop="story.setSkipped(b, !b.skipped)">
              <v-icon>{{ b.skipped ? 'mdi-restore' : 'mdi-debug-step-over' }}</v-icon>
              <v-tooltip activator="parent" location="top">{{ b.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow') }}</v-tooltip>
            </v-btn>
            <v-btn icon variant="text" size="small" density="comfortable" color="success" @click.stop="markPlayed(b)">
              <v-icon>mdi-check</v-icon>
              <v-tooltip activator="parent" location="top">{{ $t('dashboardBoards.cards.nextSession.markPlayed') }}</v-tooltip>
            </v-btn>
          </div>
          <v-icon size="small" class="flow-chevron">{{ open.includes(b.id) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
        </div>
        <div v-if="open.includes(b.id)" class="flow-detail">
          <SharedFormattedText v-if="b.body" :text="b.body" class="text-body-medium mb-2" />
          <div v-if="b.trigger_note || b.trigger_location_name || b.trigger_npc_name" class="text-body-small text-medium-emphasis mb-2">
            <v-icon size="x-small">mdi-flash</v-icon>
            {{ [b.trigger_location_name, b.trigger_npc_name, b.trigger_note].filter(Boolean).join(' · ') }}
          </div>
          <SharedPersonCard v-for="e in b.entities.filter(e => e.type === 'NPC')" :id="e.id" :key="e.id" :name="e.name" :image="story.entities.find(x => x.id === e.id)?.image_url" class="mb-2" />
          <div v-if="b.entities.length" class="d-flex flex-wrap ga-1">
            <SharedEntityLink v-for="e in b.entities.filter(e => e.type !== 'NPC')" :id="e.id" :key="`${e.type}${e.id}`" :type="e.type" :name="e.name" class="text-body-small" />
          </div>
        </div>
      </div>
    </div>
    <div v-else class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.nextSession.empty') }}</div>

    <div class="d-flex ga-2 flex-wrap mt-auto">
      <v-btn size="small" variant="flat" color="primary" prepend-icon="mdi-weather-night" to="/tonight">{{ $t('nav.tonight') }}</v-btn>
      <v-btn size="small" variant="tonal" prepend-icon="mdi-format-list-numbered" to="/story?tab=run">{{ $t('dashboardBoards.cards.nextSession.runSheet') }}</v-btn>
      <v-btn size="small" variant="tonal" prepend-icon="mdi-notebook" to="/sessions">{{ $t('dashboardBoards.cards.nextSession.sessions') }}</v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'
import ClockDial from '~/components/story/ClockDial.vue'
import StoryClocks from '~/components/story/StoryClocks.vue'
import type { SessionRow } from '~/composables/useSessionPlan'
import { runOf } from '~~/types/session-run'
import type { StoryBeat } from '~~/types/story'

/** The run sheet: what's lined up for the session, in the order it'll happen. */
const props = defineProps<{ sessions: SessionRow[] }>()
const plan = useSessionPlan()
const story = useStoryBoardStore()
const card = useBoardCard()
const { t } = useI18n()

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
const { locale } = useI18n()

const tray = computed(() => plan.tray.value.filter(b => b.status !== 'played'))
const open = ref<number[]>(typeof card.focus === 'number' ? [card.focus] : [])
onMounted(() => {
  if (card.focus) document.getElementById(`flow-${card.focus}`)?.scrollIntoView({ block: 'start' })
})
/** Up to three pictures of who's in the scene */
function facesOf(b: StoryBeat) {
  return b.entities.filter(e => e.type === 'NPC').flatMap((e) => {
    const image = story.entityById(e.id)?.image_url
    return image ? [{ id: e.id, name: e.name, image }] : []
  }).slice(0, 3)
}
function toggle(id: number) {
  open.value = open.value.includes(id) ? open.value.filter(x => x !== id) : [...open.value, id]
}
function subline(b: StoryBeat) {
  const people = b.entities.filter(e => e.type === 'NPC').map(e => e.name.split(' ')[0])
  return [b.location_name, people.slice(0, 3).join(', ') + (people.length > 3 ? ` +${people.length - 3}` : '')].filter(Boolean).join(' · ')
}

const run = computed(() => runOf(props.sessions))
const runLabel = computed(() => (run.value?.number ? t('dashboardBoards.cards.nextSession.upcoming', { n: run.value.number }) : ''))
function formatDate(d: string) {
  const date = new Date(d)
  return Number.isNaN(date.getTime()) ? d : date.toLocaleDateString(locale.value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}
</script>

<style scoped>
.tn {
  container-type: inline-size;
}
.tn-head {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 26px;
  margin-bottom: 4px;
  flex-shrink: 0;
  font-size: 0.8125rem;
}
.tn-head__title {
  flex: 1;
  min-width: 0;
  opacity: 0.7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tn-head__go {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 10px;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 700;
  text-decoration: none;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.tn-clocks {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  padding: 2px 0 6px;
  flex-shrink: 0;
}
.tn-clock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  font-weight: 600;
}
.tn-played {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  margin-bottom: 4px;
  flex-shrink: 0;
  border-radius: 8px;
  font-size: 0.75rem;
  color: rgb(var(--v-theme-success));
  background: rgba(var(--v-theme-success), 0.12);
}
.tn-played span {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tn-played button {
  font-weight: 700;
}
.tn-row {
  position: relative;
  width: 100%;
  height: 32px;
  display: flex;
  align-items: center;
  border-radius: 8px;
}
.tn-row:hover,
.tn-row:focus-within {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.tn-row--next {
  background: rgba(var(--v-theme-primary), 0.1);
}
.tn-row--skipped {
  opacity: 0.5;
}
.tn-row--skipped .tn-row__title {
  text-decoration: line-through;
}
.tn-row__open {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 6px;
  text-align: left;
}
.tn-row__n {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: 0.6875rem;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.tn-row--next .tn-row__n {
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.tn-row__title {
  flex: 1;
  min-width: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tn-row__faces {
  display: flex;
}
.tn-row__faces img {
  width: 24px;
  height: 24px;
  object-fit: cover;
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-surface));
}
.tn-row__faces img + img {
  margin-left: -8px;
}
/* A narrow card keeps its room for the names */
@container (max-width: 340px) {
  .tn-row__faces {
    display: none;
  }
}
/* Skip and played: always there for the next scene, over the faces on hover for the rest */
.tn-row__do {
  position: absolute;
  right: 2px;
  display: flex;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  opacity: 0;
}
.tn-row--next .tn-row__do {
  position: static;
  background: none;
}
.tn-row:hover .tn-row__do,
.tn-row:focus-within .tn-row__do,
.tn-row--next .tn-row__do {
  opacity: 1;
}
.tn-row__do button {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 8px;
}
.tn-row__do button:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.tn-row__check {
  color: rgb(var(--v-theme-success));
}
.flow {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
}
.flow-item {
  border-radius: 8px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
}
.flow-item--next {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.06);
}
.flow-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  cursor: pointer;
}
.flow-num {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.flow-item--next .flow-num {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
}
.flow-main {
  flex: 1;
  min-width: 0;
}
.flow-title {
  font-weight: 600;
  line-height: 1.25;
}
.flow-actions {
  display: flex;
  flex-shrink: 0;
}
.flow-next {
  display: block;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
  margin-right: 6px;
}
.flow-sub {
  font-size: 12px;
  opacity: 0.7;
}
.flow-detail {
  padding: 0 10px 10px 42px;
}
.flow-item--skipped {
  opacity: 0.5;
  border-style: dashed;
}
.flow-next--skipped {
  color: inherit;
}
</style>
