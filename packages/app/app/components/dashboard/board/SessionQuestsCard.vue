<template>
  <div v-if="!card.full && rows.length" class="d-flex flex-column h-100">
    <FitList v-slot="{ item: r }" :items="rows" :row="28" :key-of="r => r.key">
      <button type="button" class="bare q-row" :class="{ 'q-row--head': !r.beat, 'q-row--done': r.beat?.status === 'played' }" @click="card.showAll(r.key)">
        <v-icon size="16" :color="r.beat ? undefined : 'primary'">{{ r.icon }}</v-icon>
        <span class="q-row__title">{{ r.title }}</span>
        <span v-if="r.beat?.location_name" class="q-row__place">{{ r.beat.location_name }}</span>
      </button>
    </FitList>
  </div>
  <div v-else-if="plan.groups.value.length" class="d-flex flex-column ga-3">
    <div v-for="g in plan.groups.value" :key="g.key">
      <!-- Quest / cluster: click to read its notes -->
      <div class="group-head d-flex align-start rounded pa-1" role="button" tabindex="0" @click="toggle(g.key)" @keyup.enter="toggle(g.key)">
        <v-icon size="small" class="mr-1 mt-1" color="primary">{{ g.cluster ? 'mdi-script-text' : 'mdi-creation' }}</v-icon>
        <div class="flex-grow-1 min-w-0">
          <div class="font-weight-bold">{{ g.cluster?.title ?? $t('dashboardBoards.cards.sessionQuests.loose') }}</div>
          <EntityLink v-if="g.cluster?.quest_id" :id="g.cluster.quest_id" type="quest" :name="g.cluster.quest_name" class="text-body-small" @click.stop />
        </div>
        <v-icon v-if="g.cluster?.notes" size="small" class="text-medium-emphasis mt-1">{{ open.has(g.key) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
      </div>
      <div v-if="g.cluster?.notes && open.has(g.key)" class="details text-body-small ml-7 mb-1">{{ summaryText(g.cluster.notes) }}</div>

      <!-- Beats: click one to read it -->
      <div v-for="b in g.beats" :key="b.id" class="ml-5">
        <div class="beat d-flex align-start rounded pa-1" role="button" tabindex="0" @click="toggle(`b${b.id}`)" @keyup.enter="toggle(`b${b.id}`)">
          <v-icon size="x-small" class="mr-2 mt-1" :color="b.status === 'played' ? 'success' : undefined">{{ b.status === 'played' ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>
          <div class="flex-grow-1 min-w-0 text-body-medium" :class="{ 'text-medium-emphasis': b.status === 'played' }">
            {{ b.title }}
            <span v-if="b.location_name" class="text-body-small text-medium-emphasis">· {{ b.location_name }}</span>
          </div>
          <v-icon v-if="hasDetails(b)" size="small" class="text-medium-emphasis">{{ open.has(`b${b.id}`) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
        </div>
        <div v-if="open.has(`b${b.id}`) && hasDetails(b)" class="details ml-6 mb-2">
          <div v-if="b.body" class="text-body-small mb-1">{{ summaryText(b.body) }}</div>
          <div v-if="b.location_id || b.entities.length" class="d-flex flex-wrap ga-1">
            <v-chip v-if="b.location_id" size="x-small" variant="tonal" prepend-icon="mdi-map-marker">
              <EntityLink :id="b.location_id" type="Location" :name="b.location_name" />
            </v-chip>
            <v-chip v-for="e in b.entities" :key="`${e.type}${e.id}`" size="x-small" variant="tonal">
              <EntityLink :id="e.id" :type="e.type" :name="e.name" />
            </v-chip>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div v-else class="text-body-medium text-medium-emphasis">
    {{ $t('dashboardBoards.cards.sessionQuests.empty') }}
    <v-btn variant="text" size="small" color="primary" to="/story">{{ $t('dashboardBoards.toStory') }}</v-btn>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'
import EntityLink from '~/components/shared/EntityLink.vue'
import type { StoryBeat } from '~~/types/story'

/** The current session's questline: tray beats grouped by quest. Click to read the details. */
const { t } = useI18n()
const plan = useSessionPlan()
const card = useBoardCard()
const open = ref(new Set<string>(card.focus ? [String(card.focus)] : []))
/** Quest names and their scenes as one list of lines */
const rows = computed(() => plan.groups.value.flatMap(g => [
  { key: g.key, title: g.cluster?.title ?? t('dashboardBoards.cards.sessionQuests.loose'), icon: g.cluster ? 'mdi-script-text' : 'mdi-creation', beat: null as StoryBeat | null },
  ...g.beats.map(b => ({ key: `b${b.id}`, title: b.title, icon: b.status === 'played' ? 'mdi-check-circle' : 'mdi-circle-small', beat: b as StoryBeat | null })),
]))
function toggle(key: string) {
  const next = new Set(open.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  open.value = next
}
const hasDetails = (b: StoryBeat) => !!(b.body || b.location_id || b.entities.length)
</script>

<style scoped>
.q-row {
  width: 100%;
  height: 28px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 6px 0 14px;
  border-radius: 8px;
  font-size: 0.8125rem;
  text-align: left;
}
.q-row--head {
  padding-left: 4px;
  font-weight: 700;
}
.q-row--done {
  opacity: 0.5;
}
.q-row:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.q-row__title {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.q-row__place {
  max-width: 40%;
  font-size: 0.75rem;
  opacity: 0.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.group-head,
.beat {
  cursor: pointer;
}
.group-head:hover,
.beat:hover {
  background: rgba(var(--v-theme-primary), 0.06);
}
.details {
  white-space: pre-line;
  border-left: 2px solid rgba(var(--v-theme-primary), 0.35);
  padding-left: 8px;
}
.min-w-0 {
  min-width: 0;
}
</style>
