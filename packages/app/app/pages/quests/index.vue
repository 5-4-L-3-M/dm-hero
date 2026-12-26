<template>
  <v-container fluid>
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-script-text" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>
    <template v-else>
      <UiPageHeader :title="$t('quests.title')" icon="mdi-script-text" :color="ENTITY_COLORS.quest" help="quests">
        <template v-if="!board" #actions>
          <v-text-field v-if="searching" v-model="search" autofocus density="compact" variant="solo-filled" flat hide-details clearable rounded="pill" prepend-inner-icon="mdi-magnify" :placeholder="$t('quests.searchPlaceholder')" class="find" @blur="searching = !!search" />
          <v-btn v-else icon="mdi-magnify" size="small" variant="text" :aria-label="$t('common.search')" @click="searching = true" />
          <SharedListFilter :filter="filter" kind="quest" words="quests" />
          <v-btn color="primary" variant="flat" size="small" prepend-icon="mdi-plus" @click="editing = true">{{ $t('quests.new') }}</v-btn>
        </template>
      </UiPageHeader>

      <nav class="boards">
        <button type="button" class="bare tab" :class="{ 'tab--on': !board }" :style="{ '--c': tone(ENTITY_COLORS.quest) }" :aria-pressed="!board" @click="show(null)"><v-icon size="22">mdi-script-text</v-icon>{{ $t('quests.title') }}</button>
        <button v-for="b in world.boards" :key="b.id" type="button" class="bare tab" :class="{ 'tab--on': board?.id === b.id }" :style="{ '--c': tone(b.color) }" :aria-pressed="board?.id === b.id" @click="show(b.id)">
          <v-icon size="22">{{ b.icon }}</v-icon>{{ b.name }}
          <v-icon v-if="b.for_players" size="15" class="tab__seen">mdi-monitor-eye</v-icon>
          <v-tooltip v-if="b.for_players" activator="parent" location="bottom">{{ $t('bigWorld.board.forPlayers') }}</v-tooltip>
        </button>
        <v-menu v-model="adding" :close-on-content-click="false">
          <template #activator="{ props: menu }">
            <button v-bind="menu" type="button" class="bare tab tab--add"><v-icon size="22">mdi-plus</v-icon>{{ $t('bigWorld.board.add') }}</button>
          </template>
          <v-card width="320" class="pa-3" border elevation="8">
            <div v-if="ideas.length" class="ideas">
              <button v-for="i in ideas" :key="i.name" type="button" class="bare idea" :style="{ '--c': tone(i.color) }" @click="add(i)"><v-icon size="28">{{ i.icon }}</v-icon>{{ i.name }}</button>
            </div>
            <v-text-field v-model="name" :label="$t('bigWorld.board.name')" variant="outlined" density="compact" hide-details @keydown.enter="add({ name })">
              <template #append-inner><v-btn icon="mdi-plus" size="x-small" variant="text" :disabled="!name.trim()" :aria-label="$t('bigWorld.board.add')" @click="add({ name })" /></template>
            </v-text-field>
          </v-card>
        </v-menu>
      </nav>

      <WorldBoardTab v-if="board" :key="board.id" :board="board" @removed="show(null)" />
      <ClientOnly v-else><QuestBoard :quests="shown" :filtering="filter.active.value || !!search?.trim()" :highlight-id="Number(route.query.highlight) || null" /></ClientOnly>
      <QuestEditDialog v-model:show="editing" :quest-id="null" initial-status="active" />
    </template>
  </v-container>
</template>

<script setup lang="ts">
import QuestBoard from '~/components/quests/QuestBoard.vue'
import QuestEditDialog from '~/components/quests/QuestEditDialog.vue'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { colorCss, storylineColor, type Quest } from '~~/types/story'

/** Every board in one place: the quests, and the DM's own (wanted, missing, jobs) */
const route = useRoute()
const router = useRouter()
const campaignStore = useCampaignStore()
const store = useStoryBoardStore()
const world = useWorldStore()
const looks = useStatusLooks()
const tone = useThemeTone()
const { t } = useI18n()

const campaignId = computed(() => campaignStore.activeCampaignIdNumber)
onMounted(() => watch(campaignId, (id) => {
  store.load(id)
  store.loadQuests()
  world.load(id)
}, { immediate: true }))

const board = computed(() => world.boards.find(b => b.id === Number(route.query.board)))
const show = (id: number | null) => router.replace({ query: id ? { board: id } : {} })

// --- search: words anywhere in the quest, or in the story behind it ---
const search = ref(typeof route.query.search === 'string' ? route.query.search : '')
const searching = ref(!!search.value)
const textOf = computed(() => new Map(store.quests.map((q) => {
  const parts: (string | null)[] = [q.name, q.description, q.reward, q.location_name, ...q.objectives.map(o => o.text), ...[...q.givers, ...q.involved].map(e => e.name)]
  for (const c of store.clusters.filter(c => c.quest_id === q.id)) {
    parts.push(c.title, c.notes, c.location_name)
    for (const b of store.beatsOf(c.id)) parts.push(b.title, b.body, b.location_name, ...b.entities.map(e => e.name))
  }
  return [q.id, parts.filter(Boolean).join('\n').toLowerCase()]
})))
const filter = useListFilter<Quest>({
  list: () => store.activeQuests,
  all: () => store.activeQuests,
  statusOf: q => q.status,
  statusLook: key => looks.quests.value.find(s => s.key === key) ?? { label: key, icon: 'mdi-script-text', color: ENTITY_COLORS.quest },
  kindsOf: q => [q.importance === 'major' && 'major', q.optional && 'optional', q.storyline_id && String(q.storyline_id)].filter(k => !!k) as string[],
  kindLook: (key) => {
    if (key === 'major') return { label: t('quests.major'), icon: 'mdi-star', color: '#d19a2a' }
    if (key === 'optional') return { label: t('quests.optionalKind'), icon: 'mdi-source-branch', color: '#8a94a0' }
    const line = store.storylines.find(l => l.id === Number(key))
    return { label: line?.name ?? key, icon: 'mdi-circle', color: line ? colorCss(storylineColor(line)) : '#8a94a0' }
  },
})
const shown = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase()
  return q ? filter.shown.value.filter(x => textOf.value.get(x.id)?.includes(q)) : filter.shown.value
})
const editing = ref(false)

// --- new boards ---
const adding = ref(false)
const name = ref('')
const ideas = computed(() => [
  { name: t('bigWorld.board.ideas.wanted'), icon: 'mdi-skull', color: '#d9534f' },
  { name: t('bigWorld.board.ideas.missing'), icon: 'mdi-account-search', color: '#d19a2a' },
  { name: t('bigWorld.board.ideas.jobs'), icon: 'mdi-hammer-wrench', color: '#3fa777' },
].filter(i => !world.boards.some(b => b.name === i.name)))
async function add(data: { name: string, icon?: string, color?: string }) {
  if (!data.name.trim()) return
  adding.value = false
  name.value = ''
  show(await world.add('boards', { ...data, name: data.name.trim() }))
}
</script>

<style scoped>
.find {
  width: 280px;
}
.boards {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0 18px;
}
.tab {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 9px 16px;
  font-size: 16px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 12px;
}
.tab > .v-icon {
  color: var(--c);
}
.tab__seen {
  opacity: 0.7;
}
.tab:hover {
  background: color-mix(in srgb, var(--c) 14%, transparent);
}
.tab--on,
.tab--on:hover {
  background: color-mix(in srgb, var(--c) 26%, transparent);
  box-shadow: inset 0 -3px var(--c);
}
.tab--add {
  --c: rgb(var(--v-theme-on-surface));
  background: none;
  outline: 2px dashed rgba(var(--v-theme-on-surface), 0.22);
  outline-offset: -2px;
}
.ideas {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}
.idea {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  align-items: center;
  padding: 10px 6px 8px;
  font-size: 14px;
  font-weight: 600;
  border-radius: 10px;
}
.idea .v-icon {
  color: var(--c);
}
.idea:hover {
  background: color-mix(in srgb, var(--c) 18%, transparent);
}
</style>
