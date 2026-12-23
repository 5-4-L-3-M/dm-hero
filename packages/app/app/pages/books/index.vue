<template>
  <v-container fluid>
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-bookshelf" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>

    <template v-else>
      <div class="d-flex align-center flex-wrap ga-3 mb-4">
        <h1 class="text-headline-medium font-weight-bold"><v-icon icon="mdi-bookshelf" size="30" class="mr-2" color="primary" />{{ $t('nav.books') }}</h1>
        <v-spacer />
        <v-btn variant="text" prepend-icon="mdi-plus" to="/roster">{{ $t('bigWorld.books.add') }}</v-btn>
      </div>
      <v-progress-linear v-if="!world.loaded" indeterminate class="mb-3" />

      <!-- The shelf -->
      <div class="shelf">
        <button v-for="b in world.books" :key="b.id" type="button" class="bare spine" :class="{ 'spine--open': b.id === open?.id }" :style="{ '--book': tint(b) }" :aria-pressed="b.id === open?.id" @click="pick(b.id)">
          <img v-if="b.image_url || b.map_image" :src="`/uploads/${b.image_url || b.map_image}`" alt="" class="spine__pic" />
          <span v-else class="spine__pic spine__pic--none"><v-icon size="40">mdi-book-open-variant</v-icon></span>
          <span class="spine__name">{{ b.name }}</span>
          <span class="spine__notes">
            <span v-if="partyIn(b)" class="spine__here"><v-icon size="15">mdi-map-marker</v-icon>{{ $t('bigWorld.books.partyHere') }}</span>
            <span><v-icon size="15">mdi-script-text-outline</v-icon>{{ $t('bigWorld.books.waiting', { n: scenes(b).length }, scenes(b).length) }}</span>
            <span v-if="b.open_roles"><v-icon size="15">mdi-account-question</v-icon>{{ $t('bigWorld.books.openRoles', { n: b.open_roles }, b.open_roles) }}</span>
          </span>
        </button>
      </div>

      <!-- The open one: columns of cards, each as tall as it needs to be -->
      <div v-if="open" class="pages" :style="{ '--book': tint(open) }">
        <section class="page">
          <header>
            <v-icon size="20">mdi-map</v-icon><h2>{{ open.map_name ?? $t('nav.maps') }}</h2>
            <v-menu :close-on-content-click="false">
              <template #activator="{ props: menu }"><v-btn v-bind="menu" icon="mdi-tune" size="x-small" variant="text" :title="$t('bigWorld.books.setUp')" :aria-label="$t('bigWorld.books.setUp')" /></template>
              <v-card width="320" class="pa-3" border elevation="8">
                <v-autocomplete :model-value="open.home_id" :items="story.locations" item-title="name" item-value="id" :label="$t('bigWorld.books.home')" :hint="$t('bigWorld.books.homeHint')" persistent-hint variant="outlined" density="compact" class="mb-3" @update:model-value="world.changeBook(open!.id, { home_id: $event })" />
                <v-select :model-value="open.map_id" :items="maps" item-title="name" item-value="id" :label="$t('bigWorld.books.map')" variant="outlined" density="compact" hide-details class="mb-3" @update:model-value="world.changeBook(open!.id, { map_id: $event })" />
                <div class="d-flex flex-wrap ga-2">
                  <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': tint(open) === c }" :style="{ background: c }" :aria-label="c" @click="world.changeBook(open!.id, { color: c })" />
                </div>
              </v-card>
            </v-menu>
          </header>
          <NuxtLink v-if="open.map_image" :to="`/maps?map=${open.map_id}`"><img :src="`/uploads/${open.map_image}`" :alt="open.map_name ?? ''" class="page__map" /></NuxtLink>
          <p v-else class="page__none">{{ $t('bigWorld.books.noMap') }}</p>
          <SharedEntityLink v-if="open.home_id" :id="open.home_id" type="Location" :name="open.home_name ?? ''" />
        </section>

        <section class="page">
          <header>
            <v-icon size="20">mdi-gavel</v-icon><h2>{{ $t('tonight.boxes.town') }}</h2>
            <v-btn v-if="!writing" icon="mdi-pencil" size="x-small" variant="text" :aria-label="$t('common.edit')" @click="write" />
          </header>
          <template v-if="writing">
            <SharedTextArea v-model="draft" auto-grow rows="4" variant="outlined" density="compact" hide-details autofocus />
            <div class="d-flex justify-end ga-2 mt-2">
              <v-btn size="small" variant="text" @click="writing = false">{{ $t('common.cancel') }}</v-btn>
              <v-btn size="small" variant="flat" color="primary" @click="saveRules">{{ $t('common.save') }}</v-btn>
            </div>
          </template>
          <SharedFormattedText v-else-if="open.rules" :text="open.rules" />
          <button v-else type="button" class="bare page__none" @click="write">{{ $t('bigWorld.books.rulesHint') }}</button>
        </section>

        <section v-if="sway.length" class="page">
          <header><v-icon size="20">mdi-creation</v-icon><h2>{{ $t('gods.sway') }}</h2></header>
          <div v-for="s in sway" :key="s.god.id" class="sway" :style="{ '--god': tone(s.god.color) }">
            <GodsSymbol :god="s.god" :size="30" lit />
            <span class="flex-grow-1">{{ s.god.name }}<span class="sway__bar"><i :style="{ width: `${s.share}%` }" /></span></span>
          </div>
        </section>

        <section class="page">
          <header>
            <v-icon size="20">mdi-vector-square</v-icon><h2>{{ $t('bigWorld.books.threads') }}</h2>
            <v-btn size="small" variant="text" append-icon="mdi-arrow-right" :to="`/story?book=${open.id}`">{{ $t('nav.story') }}</v-btn>
          </header>
          <div v-for="c in threads(open)" :key="c.id" class="thread">
            <span class="thread__dot" :style="{ background: lineColor(c) }" />
            <span class="flex-grow-1">{{ c.title }}<small v-if="nextBeat(c)">{{ nextBeat(c) }}</small></span>
            <v-chip size="x-small" variant="tonal">{{ waitingIn(c).length }}</v-chip>
          </div>
          <p v-if="!threads(open).length" class="page__none">{{ $t('bigWorld.books.noThreads') }}</p>
        </section>

        <section v-if="ties.length" class="page">
          <header><v-icon size="20">mdi-account-star</v-icon><h2>{{ $t('bigWorld.books.champions') }}</h2></header>
          <div v-for="t in ties" :key="t.id" class="thread">
            <span class="face" :style="{ borderColor: t.color }"><img v-if="t.image_url" :src="`/uploads/${t.image_url}`" alt="" /><template v-else>{{ t.first[0] }}</template></span>
            <span class="flex-grow-1"><strong>{{ t.first }}</strong><small v-for="x in t.scenes" :key="x">{{ x }}</small></span>
          </div>
        </section>

        <section class="page">
          <header>
            <v-icon size="20">mdi-account-group</v-icon><h2>{{ $t('bigWorld.books.people') }}</h2>
            <v-btn size="small" variant="text" append-icon="mdi-arrow-right" :to="`/roster?book=${open.id}`">{{ $t('nav.roster') }}</v-btn>
          </header>
          <div v-for="g in people" :key="g.place" class="mb-3">
            <h3>{{ g.place }}</h3>
            <div v-for="r in g.roles" :key="r.id" class="person">
              <span class="face"><img v-if="r.npc!.image_url" :src="`/uploads/${r.npc!.image_url}`" alt="" /><template v-else>{{ r.npc!.name[0] }}</template></span>
              <SharedEntityLink :id="r.npc!.id" type="NPC" :name="r.npc!.name" /><span class="text-medium-emphasis">{{ r.role }}</span>
            </div>
          </div>
          <v-btn v-if="morePeople" size="small" variant="text" append-icon="mdi-chevron-down" @click="allPeople = true">{{ $t('bigWorld.books.more', { n: morePeople }) }}</v-btn>
        </section>
      </div>
    </template>
  </v-container>
</template>

<script setup lang="ts">
import { colorCss, storylineColor, type StoryBeat, type StoryCluster } from '~~/types/story'
import { BOX_COLORS } from '~/utils/tonight'
import { clusterInBook, type WorldBook } from '~~/types/bigWorld'
import type { Roster } from '~~/types/roster'

/** The world as books on a shelf: each roster book with its map, house rules, threads and people */
const route = useRoute()
const router = useRouter()
const campaignStore = useCampaignStore()
const world = useWorldStore()
const story = useStoryBoardStore()
const party = usePartyStore()
const { champions } = useChampions()
const campaignId = computed(() => campaignStore.activeCampaignIdNumber)

const roster = ref<Roster | null>(null)
const maps = ref<Array<{ id: number, name: string }>>([])
onMounted(() => watch(campaignId, async (id) => {
  if (!id) return
  world.load(id)
  story.load(id)
  party.load(id)
  const query = { campaignId: id }
  ;[roster.value, maps.value] = await Promise.all([
    $fetch<Roster>('/api/roster', { query }),
    $fetch<Array<{ id: number, name: string }>>('/api/maps', { query }),
  ])
}, { immediate: true }))

// The one the party is in opens first
const open = computed(() => world.books.find(b => b.id === Number(route.query.book)) ?? world.books.find(partyIn) ?? world.books[0] ?? null)
const pick = (id: number) => router.replace({ query: { book: id } })
const tint = (b: WorldBook) => b.color ?? BOX_COLORS[world.books.indexOf(b) % BOX_COLORS.length]!
const tone = useThemeTone()
/** Everyone and everywhere of this book a god has a hold on, weighed by how strong it is */
const sway = computed(() => {
  const b = open.value
  if (!b) return []
  const sums = world.gods.map(god => ({ god, sum: world.holds.filter(h => h.god_id === god.id && (b.location_ids.includes(h.entity_id) || b.npc_ids.includes(h.entity_id))).reduce((n, h) => n + h.strength, 0) }))
  const top = Math.max(1, ...sums.map(s => s.sum))
  return sums.filter(s => s.sum).sort((x, y) => y.sum - x.sum).map(s => ({ ...s, share: (s.sum / top) * 100 }))
})
function partyIn(b: WorldBook) {
  const at = story.settings.party_location_id
  return !!at && b.location_ids.includes(at)
}

const isWaiting = (b: StoryBeat) => b.status === 'idea' || b.status === 'ready'
const waitingIn = (c: StoryCluster) => story.beatsOf(c.id).filter(isWaiting)
const threads = (b: WorldBook) => story.clusters.filter(c => c.status !== 'resolved' && clusterInBook(c, story.beatsOf(c.id), b)).sort((x, y) => waitingIn(y).length - waitingIn(x).length)
/** Scenes set here, plus the ones in its threads that have no place yet */
function scenes(b: WorldBook) {
  const own = new Set(threads(b).map(c => c.id))
  return story.beats.filter(x => isWaiting(x) && (x.location_id ? b.location_ids.includes(x.location_id) : !!x.cluster_id && own.has(x.cluster_id)))
}
const nextBeat = (c: StoryCluster) => waitingIn(c).sort((a, b) => Number(b.status === 'ready') - Number(a.status === 'ready'))[0]?.title
function lineColor(c: StoryCluster) {
  const line = story.storylines.find(l => l.id === c.storyline_id)
  return line ? colorCss(storylineColor(line)) : 'rgba(128,128,128,.6)'
}

/** Champions with something waiting here: their own storyline, or a scene they're linked to */
const ties = computed(() => (open.value
  ? champions.value.map((p) => {
      const lines = new Set(story.storylines.filter(l => l.player_id === p.id).map(l => l.id))
      const mine = scenes(open.value!).filter(b => b.entities.some(e => e.id === p.id) || lines.has(story.clusters.find(c => c.id === b.cluster_id)?.storyline_id ?? 0))
      return { ...p, scenes: mine.slice(0, 3).map(b => b.title) }
    }).filter(p => p.scenes.length)
  : []))

const allPeople = ref(false)
watch(() => open.value?.id, () => {
  allPeople.value = false
  writing.value = false
})
const filled = computed(() => {
  const here = new Set(roster.value?.places.filter(p => p.book_id === open.value?.id).map(p => p.location_id))
  return (roster.value?.roles ?? []).filter(r => r.npc && here.has(r.location_id))
})
const morePeople = computed(() => (allPeople.value ? 0 : Math.max(0, filled.value.length - 14)))
const people = computed(() => {
  const groups = new Map<string, typeof filled.value>()
  for (const r of allPeople.value ? filled.value : filled.value.slice(0, 14)) groups.set(r.location_name, [...(groups.get(r.location_name) ?? []), r])
  return [...groups].map(([place, roles]) => ({ place, roles }))
})

const writing = ref(false)
const draft = ref('')
function write() {
  draft.value = open.value?.rules ?? ''
  writing.value = true
}
async function saveRules() {
  await world.changeBook(open.value!.id, { rules: draft.value })
  writing.value = false
}
</script>

<style scoped>
.sway {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
  font-weight: 700;
}
.sway__bar {
  display: block;
  height: 7px;
  margin-top: 3px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--god) 18%, transparent);
}
.sway__bar i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--god);
}
.shelf {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 22px;
}
.spine {
  display: flex;
  flex-direction: column;
  width: 230px;
  overflow: hidden;
  text-align: left;
  border-radius: 4px 12px 12px 4px;
  border-left: 9px solid var(--book);
  background: color-mix(in srgb, var(--book) 14%, rgb(var(--v-theme-surface)));
  cursor: pointer;
}
.spine--open {
  box-shadow: 0 0 0 2px var(--book);
}
.spine__pic {
  width: 100%;
  height: 110px;
  object-fit: cover;
}
.spine__pic--none {
  display: grid;
  place-items: center;
  color: var(--book);
}
.spine__name {
  padding: 10px 12px 2px;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
}
.spine__notes {
  display: grid;
  gap: 3px;
  padding: 4px 12px 12px;
  font-size: 13px;
}
.spine__notes > span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.spine__here {
  font-weight: 700;
  color: rgb(var(--v-theme-success));
}
.pages {
  columns: 380px;
  column-gap: 14px;
}
.page {
  margin-bottom: 14px;
  padding: 12px 14px;
  break-inside: avoid;
  border-radius: 10px;
  border-top: 4px solid var(--book);
  background: rgb(var(--v-theme-surface));
}
.page header {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  margin-bottom: 8px;
}
.page h2 {
  flex: 1;
  font-size: 17px;
}
.page h3 {
  margin-bottom: 4px;
  font-size: 13px;
  opacity: 0.7;
}
.page__map {
  display: block;
  width: 100%;
  margin-bottom: 8px;
  border-radius: 8px;
}
.page__none {
  margin: 0;
  text-align: left;
  opacity: 0.65;
}
.thread,
.person {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
  line-height: 1.3;
}
.thread small {
  display: block;
  font-size: 13px;
  opacity: 0.7;
}
.thread__dot {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.face {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  overflow: hidden;
  font-weight: 700;
  border: 2px solid transparent;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  cursor: pointer;
}
.dot--on {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 4px currentColor;
}
</style>
