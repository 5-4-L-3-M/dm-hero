<template>
  <v-container fluid class="story-page">
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-vector-square" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>

    <template v-else>
      <div class="d-flex align-center ga-1 mb-3 story-tabs">
        <!-- Once the boards are here: tabs drop a pick they don't know -->
        <v-tabs v-if="world.loaded" v-model="tab" color="primary" density="comfortable" show-arrows>
          <v-tab v-for="x in TABS" :key="x.key" :value="x.key" :prepend-icon="x.icon" class="text-none">
            {{ $t(x.title) }}
            <v-chip v-if="counts[x.key]" size="x-small" :color="x.key === 'secrets' ? '#d19a2a' : 'primary'" class="ml-2">{{ counts[x.key] }}</v-chip>
          </v-tab>
          <!-- The DM's own boards -->
          <v-tab v-for="b in world.boards" :key="`board-${b.id}`" :value="`board-${b.id}`" class="text-none">
            <v-icon start :color="b.color">{{ b.icon }}</v-icon>{{ b.name }}
            <v-icon v-if="b.for_players" end size="14" :title="$t('bigWorld.board.forPlayers')">mdi-monitor-eye</v-icon>
          </v-tab>
        </v-tabs>
        <v-menu v-model="adding" :close-on-content-click="false">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" icon="mdi-plus" size="small" variant="text" :title="$t('bigWorld.board.add')" :aria-label="$t('bigWorld.board.add')" />
          </template>
          <v-card width="300" class="pa-3" border elevation="8">
            <v-text-field v-model="name" :label="$t('bigWorld.board.name')" :placeholder="$t('bigWorld.board.nameHint')" variant="outlined" density="compact" hide-details autofocus @keydown.enter="addBoard" />
            <v-btn block color="primary" variant="flat" class="mt-2" :disabled="!name.trim()" @click="addBoard">{{ $t('bigWorld.board.add') }}</v-btn>
          </v-card>
        </v-menu>
      </div>

      <v-progress-linear v-if="store.loading && !store.board" indeterminate class="mb-3" />

      <template v-if="store.board">
        <WorldBoardTab v-if="board" :key="board.id" :board="board" @removed="tab = 'board'" />
        <QuestBoard v-else-if="tab === 'quests'" />
        <StoryRunSheet v-else-if="tab === 'run'" />
        <StoryMapTab v-else-if="tab === 'map'" />
        <WorldTruths v-else-if="tab === 'secrets'" />
        <WorldTurn v-else-if="tab === 'world'" :campaign-id="campaignId" />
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
        <StoryBoardTab v-else @open-run-sheet="tab = 'run'" />
      </template>
    </template>
  </v-container>
</template>

<script setup lang="ts">
import QuestBoard from '~/components/quests/QuestBoard.vue'
import StoryBoardTab from '~/components/story/StoryBoardTab.vue'
import StoryRunSheet from '~/components/story/StoryRunSheet.vue'
import StoryMapTab from '~/components/story/StoryMapTab.vue'
import { isRipe } from '~~/types/bigWorld'

/** Everything the DM plans with: the story, quests, own boards, secrets, loose ends and the world turn. */
const route = useRoute()
const router = useRouter()
const campaignStore = useCampaignStore()
const store = useStoryBoardStore()
const world = useWorldStore()

const campaignId = computed(() => campaignStore.activeCampaignIdNumber)
const TABS = [
  { key: 'board', icon: 'mdi-vector-square', title: 'bigWorld.tabs.story' },
  { key: 'quests', icon: 'mdi-script-text', title: 'nav.quests' },
  { key: 'run', icon: 'mdi-format-list-numbered', title: 'story.tabs.run' },
  { key: 'map', icon: 'mdi-vector-polyline', title: 'story.tabs.map' },
  { key: 'secrets', icon: 'mdi-eye-off', title: 'bigWorld.tabs.secrets' },
  { key: 'loose', icon: 'mdi-help-rhombus-outline', title: 'bigWorld.tabs.loose' },
  { key: 'world', icon: 'mdi-earth', title: 'bigWorld.tabs.world' },
]
const tab = ref(typeof route.query.tab === 'string' ? route.query.tab : 'board')
watch(tab, t => router.replace({ query: { ...route.query, tab: t === 'board' ? undefined : t, truth: t === 'secrets' ? route.query.truth : undefined } }))
// A link to another tab while this page is open
watch(() => route.query.tab, t => (tab.value = typeof t === 'string' ? t : 'board'))
const board = computed(() => world.boards.find(b => tab.value === `board-${b.id}`))
const counts = computed<Record<string, number>>(() => ({
  run: store.tray.length,
  secrets: world.truths.filter(isRipe).length,
  loose: world.waiting.length + world.fresh.length,
}))

onMounted(() => watch(campaignId, (id) => {
  store.load(id, true)
  world.load(id, true)
}, { immediate: true }))

const adding = ref(false)
const name = ref('')
async function addBoard() {
  const n = name.value.trim()
  if (!n) return
  name.value = ''
  adding.value = false
  tab.value = `board-${await world.add('boards', { name: n })}`
}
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
