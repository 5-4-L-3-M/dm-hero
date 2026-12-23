<template>
  <div class="d-flex flex-column ga-3 h-100">
    <div v-if="next">
      <div class="text-body-small text-medium-emphasis">{{ $t('dashboardBoards.cards.nextSession.latest') }}</div>
      <div class="text-title-medium font-weight-bold">
        <span v-if="next.session_number">#{{ next.session_number }} · </span>{{ next.title }}
      </div>
      <div v-if="next.date" class="text-body-small text-medium-emphasis">{{ formatDate(next.date) }}</div>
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
      <div v-for="(b, i) in tray" :key="b.id" class="flow-item" :class="{ 'flow-item--next': b.id === plan.upNext.value?.id, 'flow-item--skipped': b.skipped }">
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
import StoryClocks from '~/components/story/StoryClocks.vue'
import type { SessionRow } from '~/composables/useSessionPlan'
import type { StoryBeat } from '~~/types/story'

/** The newest session and what's lined up for it, in the order it'll happen. */
const props = defineProps<{ sessions: SessionRow[] }>()
const plan = useSessionPlan()
const story = useStoryBoardStore()
const { t } = useI18n()

/** Played: logged to the newest session and out of the tray. Undo puts it back where it was. */
const lastPlayed = ref<{ id: number, title: string, status: StoryBeat['status'], played_session_id: number | null, trayIds: number[] } | null>(null)
async function markPlayed(b: StoryBeat) {
  lastPlayed.value = { id: b.id, title: b.title, status: b.status, played_session_id: b.played_session_id, trayIds: plan.tray.value.map(x => x.id) }
  await story.updateBeat(b.id, next.value ? { played_session_id: next.value.id } : { status: 'played', in_tray: false })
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
const open = ref<number[]>([])
function toggle(id: number) {
  open.value = open.value.includes(id) ? open.value.filter(x => x !== id) : [...open.value, id]
}
function subline(b: StoryBeat) {
  const people = b.entities.filter(e => e.type === 'NPC').map(e => e.name.split(' ')[0])
  return [b.location_name, people.slice(0, 3).join(', ') + (people.length > 3 ? ` +${people.length - 3}` : '')].filter(Boolean).join(' · ')
}

const next = computed(() => [...props.sessions].sort((a, b) => (b.session_number ?? 0) - (a.session_number ?? 0) || b.id - a.id)[0] ?? null)
function formatDate(d: string) {
  const date = new Date(d)
  return Number.isNaN(date.getTime()) ? d : date.toLocaleDateString(locale.value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}
</script>

<style scoped>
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
