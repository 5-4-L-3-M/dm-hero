<template>
  <v-container fluid class="story-page">
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-vector-square" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>

    <template v-else>
      <div class="d-flex align-center ga-1 mb-3 story-tabs">
        <v-tabs v-model="tab" color="primary" density="comfortable" show-arrows>
          <v-tab v-for="x in TABS" :key="x.key" :value="x.key" :prepend-icon="x.icon" class="text-none">
            {{ $t(x.title) }}
            <v-chip v-if="counts[x.key]" size="x-small" :color="x.key === 'secrets' ? '#d19a2a' : 'primary'" class="ml-2">{{ counts[x.key] }}</v-chip>
          </v-tab>
        </v-tabs>
      </div>

      <v-progress-linear v-if="store.loading && !store.board" indeterminate class="mb-3" />

      <template v-if="store.board">
        <StoryRunSheet v-if="tab === 'run'" />
        <TonightReady v-else-if="tab === 'ready' && tonight.ready" :block="tonight.ready" />
        <StoryMapTab v-else-if="tab === 'map'" />
        <WorldTruths v-else-if="tab === 'secrets'" />
        <div v-else-if="tab === 'loose'" class="loose">
          <section>
            <h2><v-icon color="#4f8fe0" class="mr-2">mdi-help-rhombus-outline</v-icon>{{ $t('tonight.boxes.decisions') }}</h2>
            <WorldDecisions wide />
          </section>
          <section>
            <h2><v-icon color="#3fa777" class="mr-2">mdi-sprout</v-icon>{{ $t('tonight.boxes.harvest') }}</h2>
            <WorldHarvest wide />
          </section>
        </div>
        <StoryWall v-else />
      </template>
    </template>
  </v-container>
</template>

<script setup lang="ts">
import StoryWall from '~/components/story/StoryWall.vue'
import StoryRunSheet from '~/components/story/StoryRunSheet.vue'
import StoryMapTab from '~/components/story/StoryMapTab.vue'
import { isRipe } from '~~/types/bigWorld'

/** Everything the DM plans with: the story, the run sheet, secrets and loose ends. */
const route = useRoute()
const router = useRouter()
const campaignStore = useCampaignStore()
const store = useStoryBoardStore()
const world = useWorldStore()
const tonight = useTonightStore()
const cards = useCardsStore()

const campaignId = computed(() => campaignStore.activeCampaignIdNumber)
const TABS = [
  { key: 'board', icon: 'mdi-view-grid', title: 'bigWorld.tabs.story' },
  { key: 'run', icon: 'mdi-format-list-numbered', title: 'story.tabs.run' },
  { key: 'ready', icon: 'mdi-checkbox-marked-circle-outline', title: 'story.tabs.ready' },
  { key: 'map', icon: 'mdi-vector-polyline', title: 'story.tabs.map' },
  { key: 'secrets', icon: 'mdi-eye-off', title: 'bigWorld.tabs.secrets' },
  { key: 'loose', icon: 'mdi-help-rhombus-outline', title: 'bigWorld.tabs.loose' },
]
// The world turn lives on the calendar now
if (route.query.tab === 'world') await navigateTo('/calendar?pass=1', { replace: true })
// Quests and the DM's own boards share the Quests page
const moved = String(route.query.tab ?? '').match(/^(?:quests|board-(\d+))$/)
if (moved) await navigateTo(moved[1] ? `/quests?board=${moved[1]}` : '/quests', { replace: true })
const tab = ref(typeof route.query.tab === 'string' ? route.query.tab : 'board')
watch(tab, t => router.replace({ query: { ...route.query, tab: t === 'board' ? undefined : t, truth: t === 'secrets' ? route.query.truth : undefined } }))
// A link to another tab while this page is open
watch(() => route.query.tab, t => (tab.value = typeof t === 'string' ? t : 'board'))
const counts = computed<Record<string, number>>(() => ({
  run: store.tray.length,
  secrets: world.truths.filter(isRipe).length,
  loose: world.waiting.length + world.fresh.length,
}))

onMounted(() => watch(campaignId, (id) => {
  store.load(id, true)
  world.load(id, true)
}, { immediate: true }))
// The ready board reads tonight's people and places
onMounted(() => watch([campaignId, tab], async ([id, t]) => {
  if (t !== 'ready' || !id) return
  cards.load(id)
  await tonight.load(id)
  if (!tonight.ready) await tonight.addBlock('ready', true)
}, { immediate: true }))
</script>

<style scoped>
.story-tabs {
  min-height: 48px;
  min-width: 0;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
.loose {
  display: grid;
  gap: 32px;
}
.loose h2 {
  margin-bottom: 12px;
  font-size: 20px;
}
</style>
