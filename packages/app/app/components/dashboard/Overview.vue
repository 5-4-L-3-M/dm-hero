<template>
  <div class="over">
    <!-- The world: the map, its name, how far the story is -->
    <section class="hero" :class="{ 'hero--plain': !map }" :style="map ? { backgroundImage: `url('/uploads/${map.image_url}')` } : undefined">
      <NuxtLink v-if="map" to="/maps" class="hero__link" :aria-label="$t('dashboard.maps.title')" />
      <ClientOnly>
        <DashboardDice notation="2d20" :width="230" :height="180" class="hero__dice" />
      </ClientOnly>
      <div class="hero__text">
        <h1 class="hero__name">{{ name }}</h1>
        <div class="d-flex flex-wrap ga-2">
          <span v-for="f in facts" :key="f.icon" class="hero__fact"><v-icon size="16">{{ f.icon }}</v-icon>{{ f.text }}</span>
        </div>
      </div>
      <div class="hero__tools">
        <button v-for="b in tools" :key="b.icon" type="button" class="bare hero__tool" :aria-label="b.text" @click="b.run()">
          <v-icon size="20">{{ b.icon }}</v-icon>
          <v-tooltip activator="parent" location="bottom">{{ b.text }}</v-tooltip>
        </button>
      </div>
    </section>

    <div class="over__cards">
      <CardFrame v-for="c in CARDS" :key="c.type" :title="$t(c.title)" :icon="CARD_ICONS[c.type]" :color="CARD_COLORS[c.type]" :expandable="false">
        <CalendarCard v-if="c.type === 'calendar'" />
        <PinnedCard v-else-if="c.type === 'pinned'" />
        <TodosCard v-else :campaign-id="campaignId" />
      </CardFrame>
    </div>

    <!-- The wiki: one tile per kind, in that kind's color -->
    <nav class="tiles" :aria-label="$t('dashboard.categories.title')">
      <NuxtLink v-for="k in kinds" :key="k.to" :to="k.to" class="tile" :style="{ '--kind': tone(k.color) }">
        <v-icon size="30">{{ k.icon }}</v-icon>
        <span class="tile__name">{{ k.title }}</span>
        <span class="tile__count">{{ k.count }}</span>
      </NuxtLink>
    </nav>

    <!-- Rarely needed: moving a campaign in or out -->
    <div class="d-flex flex-wrap align-center ga-2">
      <v-btn v-for="m in moves" :key="m.icon" size="small" variant="text" :prepend-icon="m.icon" @click="m.run()">
        {{ m.title }}
        <v-tooltip activator="parent" location="top" max-width="280">{{ m.hint }}. {{ $t('common.betaWarning') }}</v-tooltip>
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import CardFrame from './board/CardFrame.vue'
import CalendarCard from './board/CalendarCard.vue'
import PinnedCard from './board/PinnedCard.vue'
import TodosCard from './board/TodosCard.vue'
import { CARD_COLORS, CARD_ICONS } from '~~/types/dashboard'
import type { CampaignMap } from '~~/types/map'
import { ENTITY_COLORS } from '~/utils/entityColors'

/** The campaign at a glance: its map, today, to-dos, pins and the way into the wiki. */
const props = defineProps<{ campaignId: number, name: string, maps: CampaignMap[], sessions: number, minutes: number, days: number | null }>()
const emit = defineEmits<{ ai: [], export: [], import: [], copy: [] }>()

const { t } = useI18n()
const tone = useThemeTone()
const { formatPlaytime } = usePlaytime()
const entities = useEntitiesStore()

const CARDS = [
  { type: 'calendar', title: 'dashboard.calendar.title' },
  { type: 'pinned', title: 'dashboard.pinboard.title' },
  { type: 'todos', title: 'dashboard.notes.title' },
] as const

const map = computed(() => props.maps[0])
const facts = computed(() => [
  { icon: 'mdi-book-open-page-variant', text: t('dashboard.sessionCount', { n: props.sessions }, props.sessions) },
  ...(props.minutes ? [{ icon: 'mdi-clock-outline', text: formatPlaytime(props.minutes) }] : []),
  ...(props.days !== null ? [{ icon: 'mdi-flag-checkered', text: t('dashboard.calendar.daysSinceStart', { days: props.days }) }] : []),
])
const tools = computed(() => [
  { icon: 'mdi-robot-happy-outline', text: t('connectAi.button'), run: () => emit('ai') },
  { icon: 'mdi-swap-horizontal', text: t('dashboard.switch'), run: () => navigateTo('/campaigns') },
])
const kinds = computed(() => [
  { title: t('categories.npcs.title'), icon: 'mdi-account-group', color: ENTITY_COLORS.npc, to: '/npcs', count: entities.npcs.length },
  { title: t('categories.locations.title'), icon: 'mdi-map-marker', color: ENTITY_COLORS.location, to: '/locations', count: entities.locations.length },
  { title: t('categories.factions.title'), icon: 'mdi-shield', color: ENTITY_COLORS.faction, to: '/factions', count: entities.factions.length },
  { title: t('categories.items.title'), icon: 'mdi-sword', color: ENTITY_COLORS.item, to: '/items', count: entities.items.length },
  { title: t('categories.lore.title'), icon: 'mdi-book-open-variant', color: ENTITY_COLORS.lore, to: '/lore', count: entities.lore.length },
  { title: t('categories.players.title'), icon: 'mdi-account-star', color: ENTITY_COLORS.player, to: '/players', count: entities.players.length },
  { title: t('categories.sessions.title'), icon: 'mdi-book-open-page-variant', color: '#4f8fe0', to: '/sessions', count: props.sessions },
  { title: t('groups.title'), icon: 'mdi-folder-multiple', color: '#9370db', to: '/groups', count: entities.groups.length },
])
const moves = computed(() => [
  { run: () => emit('export'), icon: 'mdi-export', title: t('campaigns.export.title'), hint: t('dashboard.exportHint') },
  { run: () => emit('import'), icon: 'mdi-import', title: t('campaigns.import.title'), hint: t('dashboard.importHint') },
  { run: () => emit('copy'), icon: 'mdi-content-copy', title: t('entities.copyToCampaign.title'), hint: t('dashboard.copyHint') },
])
</script>

<style scoped>
.over {
  display: grid;
  gap: var(--room, 16px);
}
.hero {
  position: relative;
  display: flex;
  align-items: flex-end;
  height: 230px;
  overflow: hidden;
  color: #fff;
  background-position: center;
  background-size: cover;
  border-radius: 14px;
}
.hero::before {
  position: absolute;
  inset: 0;
  content: '';
  background: linear-gradient(to top, rgb(0 0 0 / 78%), rgb(0 0 0 / 8%) 65%);
}
.hero--plain {
  height: 170px;
  background: linear-gradient(120deg, rgb(var(--v-theme-primary)), rgb(var(--v-theme-surface-variant)));
}
.hero__link {
  position: absolute;
  inset: 0;
}
.hero__dice {
  position: absolute;
  right: 90px;
  bottom: 10px;
}
.hero__text {
  position: relative;
  padding: 16px 20px;
  pointer-events: none;
}
.hero__name {
  margin-bottom: 8px;
  font-size: 34px;
  font-weight: 800;
  line-height: 1.1;
}
.hero__fact {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 3px 11px;
  font-size: 13px;
  font-weight: 600;
  background: rgb(0 0 0 / 45%);
  border-radius: 20px;
}
.hero__tools {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 8px;
}
.hero__tool {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  background: rgb(0 0 0 / 50%);
  border-radius: 50%;
}
.hero__tool:hover {
  background: rgb(0 0 0 / 75%);
}
.over__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: inherit;
  align-items: start;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(128px, 1fr));
  gap: 10px;
}
.tile {
  display: grid;
  justify-items: center;
  padding: 14px 8px 10px;
  color: var(--kind);
  text-decoration: none;
  border: 1.5px solid color-mix(in srgb, var(--kind) 45%, transparent);
  border-radius: 12px;
  transition: background 0.15s, border-color 0.15s;
}
.tile:hover,
.tile:focus-visible {
  background: color-mix(in srgb, var(--kind) 20%, transparent);
  border-color: var(--kind);
}
.tile__name {
  margin-top: 6px;
  font-size: 14px;
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
}
.tile__count {
  font-size: 13px;
  font-weight: 700;
}
</style>
