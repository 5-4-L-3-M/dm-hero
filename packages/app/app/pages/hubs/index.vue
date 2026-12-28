<template>
  <v-container fluid>
    <div v-if="!campaignId" class="text-center py-16">
      <v-icon icon="mdi-bookshelf" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>

    <template v-else>
      <UiPageHeader :title="$t('nav.books')" icon="mdi-city-variant-outline" color="#3fa777" :count="world.books.length" help="hubs">
        <template #actions>
          <v-menu v-model="adding" :close-on-content-click="false" location="bottom end">
            <template #activator="{ props: menu }"><v-btn v-bind="menu" color="primary" variant="flat" prepend-icon="mdi-plus">{{ $t('bigWorld.books.add') }}</v-btn></template>
            <v-card width="340" class="pa-3" border elevation="8">
              <v-autocomplete :items="notHubs" item-title="name" item-value="id" :label="$t('bigWorld.books.addHint')" variant="outlined" density="compact" autofocus hide-details @update:model-value="addHub" />
            </v-card>
          </v-menu>
        </template>
      </UiPageHeader>
      <v-progress-linear v-if="!world.loaded" indeterminate class="mb-3" />

      <!-- In a hub: the others as one slim row. The first button brings the big pictures back -->
      <nav v-if="open" class="slim" :aria-label="$t('nav.books')">
        <button type="button" class="bare slim__all" :aria-label="$t('bigWorld.books.all')" @click="router.replace({ query: { all: 1 } })"><v-icon size="22">mdi-view-grid-outline</v-icon><v-tooltip activator="parent" location="bottom">{{ $t('bigWorld.books.all') }}</v-tooltip></button>
        <button v-for="b in world.books" :key="b.id" type="button" class="bare slim__hub" :class="{ 'slim__hub--open': b.id === open.id }" :style="{ '--book': tone(tint(b)) }" :aria-pressed="b.id === open.id" @click="pick(b.id)">
          <img v-if="b.image_url || b.map_image" :src="`/uploads/${b.image_url || b.map_image}`" alt="" />
          <span v-else class="slim__none"><v-icon size="20">mdi-city-variant-outline</v-icon></span>
          <span>{{ b.name }}</span>
          <v-icon v-if="partyIn(b)" size="18" color="success" :aria-label="$t('bigWorld.books.partyHere')">mdi-map-marker<v-tooltip activator="parent" location="bottom">{{ $t('bigWorld.books.partyHere') }}</v-tooltip></v-icon>
        </button>
      </nav>

      <p v-if="!open" class="about">{{ $t('bigWorld.books.about') }}</p>
      <SharedListBar v-if="!open" :list="hubList" no-view />
      <div v-if="!open" class="hubs">
        <button v-for="b in hubList.shown" :key="b.id" type="button" class="bare hub" :style="{ '--book': tone(tint(b)) }" @click="pick(b.id)">
          <img v-if="b.image_url || b.map_image" :src="`/uploads/${b.image_url || b.map_image}`" alt="" class="hub__pic" />
          <span v-else class="hub__pic hub__pic--none"><v-icon size="56">mdi-city-variant-outline</v-icon></span>
          <span v-if="partyIn(b)" class="hub__here"><v-icon size="16">mdi-map-marker</v-icon>{{ $t('bigWorld.books.partyHere') }}</span>
          <span class="hub__foot">
            <span class="hub__name">{{ b.name }}</span>
            <span class="hub__counts">
              <span><v-icon size="16">mdi-store</v-icon>{{ b.places.length }}<v-tooltip activator="parent" location="top">{{ $t('bigWorld.books.places') }}</v-tooltip></span>
              <span><v-icon size="16">mdi-account</v-icon>{{ b.npc_ids.length }}<v-tooltip activator="parent" location="top">{{ $t('bigWorld.books.people') }}</v-tooltip></span>
              <span><v-icon size="16">mdi-script-text-outline</v-icon>{{ scenes(b).length }}<v-tooltip activator="parent" location="top">{{ $t('bigWorld.books.waiting', { n: scenes(b).length }, scenes(b).length) }}</v-tooltip></span>
              <span v-if="b.open_roles"><v-icon size="16">mdi-account-question</v-icon>{{ b.open_roles }}<v-tooltip activator="parent" location="top">{{ $t('bigWorld.books.openRoles', { n: b.open_roles }, b.open_roles) }}</v-tooltip></span>
            </span>
          </span>
        </button>
      </div>

      <template v-if="open">
        <div class="now" :style="{ '--book': tone(tint(open)) }">
          <h2><SharedEntityLink v-if="open.home_id" :id="open.home_id" type="Location" :name="open.name" /><template v-else>{{ open.name }}</template></h2>
          <v-menu :close-on-content-click="false">
            <template #activator="{ props: menu }"><v-btn v-bind="menu" icon="mdi-pencil" size="small" variant="text" :title="$t('bigWorld.books.setUp')" :aria-label="$t('bigWorld.books.setUp')" /></template>
            <v-card width="340" class="pa-3" border elevation="8">
              <v-autocomplete :model-value="open.home_id" :items="story.locations" item-title="name" item-value="id" :label="$t('bigWorld.books.home')" :hint="$t('bigWorld.books.homeHint')" persistent-hint variant="outlined" density="compact" class="mb-3" @update:model-value="world.changeBook(open!.id, { home_id: $event })" />
              <v-text-field :model-value="open.name" :label="$t('bigWorld.books.name')" :hint="$t('bigWorld.books.nameHint')" persistent-hint maxlength="80" variant="outlined" density="compact" class="mb-3" @change="(e: Event) => world.changeBook(open!.id, { name: (e.target as HTMLInputElement).value || open!.home_name || open!.name })" />
              <v-select :model-value="open.map_id" :items="maps" item-title="name" item-value="id" :label="$t('bigWorld.books.map')" variant="outlined" density="compact" hide-details class="mb-3" @update:model-value="world.changeBook(open!.id, { map_id: $event })" />
              <div class="d-flex flex-wrap ga-2">
                <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': tint(open) === c }" :style="{ background: c }" :aria-label="c" @click="world.changeBook(open!.id, { color: c })" />
              </div>
              <v-btn v-if="world.books.length > 1" size="small" variant="text" color="error" class="mt-3" prepend-icon="mdi-close" @click="remove">{{ removing ? $t('bigWorld.books.removeAsk', { other: world.books.find(b => b.id !== open!.id)!.name }) : $t('bigWorld.books.remove') }}</v-btn>
            </v-card>
          </v-menu>
        </div>

        <!-- Where you can go in it, as pictures -->
        <SharedListBar :list="places" />
        <div v-if="open.places.length" class="inside" :class="{ 'inside--rows': rows }">
          <SharedPlaceTile v-for="p in shops" :id="p.id" :key="p.id" :name="p.name" :image="p.image_url" :type="p.type" :row="rows" />
          <button v-if="places.shown.length > shops.length" type="button" class="bare inside__more" @click="allPlaces = true">{{ $t('bigWorld.books.morePlaces', { n: places.shown.length - shops.length }) }}</button>
        </div>
        <p v-if="places.active && !places.shown.length" class="page__none mb-4">{{ $t('listBar.none') }}</p>
        <p v-if="!open.places.length" class="page__none mb-4">{{ $t('bigWorld.books.noPlaces') }}</p>
      </template>

      <!-- The rest of it: columns of cards, each as tall as it needs to be -->
      <div v-if="open" class="pages" :style="{ '--book': tone(tint(open)) }">
        <section v-if="filled.length || open.open_roles" class="page">
          <header>
            <v-icon size="20">mdi-account-group</v-icon><h3>{{ $t('bigWorld.books.people') }}</h3>
            <v-btn size="small" variant="text" append-icon="mdi-arrow-right" :to="`/roster?book=${open.id}`">{{ $t('bigWorld.books.roster') }}</v-btn>
          </header>
          <div v-for="g in people" :key="g.place" class="mb-3">
            <h4>{{ g.place }}</h4>
            <div class="faces"><SharedFace v-for="r in g.roles" :id="r.npc!.id" :key="r.id" :name="r.npc!.name" :image="r.npc!.image_url" :note="r.role" /></div>
          </div>
          <v-btn v-if="morePeople" size="small" variant="text" append-icon="mdi-chevron-down" @click="allPeople = true">{{ $t('bigWorld.books.more', { n: morePeople }) }}</v-btn>
        </section>

        <section class="page">
          <header>
            <v-icon size="20">mdi-gavel</v-icon><h3>{{ $t('bigWorld.books.rulesTitle') }}</h3>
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

        <section v-if="open.map_image" class="page page--map">
          <NuxtLink :to="`/maps?map=${open.map_id}`" :aria-label="open.map_name ?? $t('nav.maps')"><img :src="`/uploads/${open.map_image}`" :alt="open.map_name ?? ''" /></NuxtLink>
        </section>

        <section v-if="sway.length" class="page">
          <header><v-icon size="20">mdi-creation</v-icon><h3>{{ $t('gods.sway') }}</h3></header>
          <div v-for="s in sway" :key="s.god.id" class="sway" :style="{ '--god': tone(s.god.color) }">
            <GodsSymbol :god="s.god" :size="30" lit />
            <span class="flex-grow-1">{{ s.god.name }}<span class="sway__bar"><i :style="{ width: `${s.share}%` }" /></span></span>
          </div>
        </section>

        <section class="page">
          <header>
            <v-icon size="20">mdi-vector-square</v-icon><h3>{{ $t('bigWorld.books.threads') }}</h3>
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
          <header><v-icon size="20">mdi-account-star</v-icon><h3>{{ $t('bigWorld.books.champions') }}</h3></header>
          <div v-for="t in ties" :key="t.id" class="thread thread--tie">
            <SharedFace :id="t.id" type="Player" :name="t.name" :image="t.image_url" :ring="t.color" :size="40" bare />
            <span class="flex-grow-1"><strong>{{ t.first }}</strong><small v-for="x in t.scenes" :key="x">{{ x }}</small></span>
          </div>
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

/** Hubs: the cities, towns and ships of the world, each with its places, people, house rules, stories and map */
definePageMeta({ alias: '/books' })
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

// The one the party is in opens first; ?all shows every hub as a big picture
const open = computed(() => (route.query.all ? null : world.books.find(b => b.id === Number(route.query.book)) ?? world.books.find(partyIn) ?? world.books[0] ?? null))
const pick = (id: number) => router.replace({ query: { book: id } })
const tint = (b: WorldBook) => b.color ?? BOX_COLORS[world.books.indexOf(b) % BOX_COLORS.length]!
const tone = useThemeTone()
const { t, te } = useI18n()
const typeName = (type: string) => (te(`locations.types.${type}`) ? t(`locations.types.${type}`) : type)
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

// Pictures first, then the ones with people in them
const allPlaces = ref(false)
const { getLocationTypeIcon, getLocationTypeColor } = useEntityIcons()
const places = useGrowingList({
  key: 'hub-places',
  own: true,
  items: () => [...(open.value?.places ?? [])].sort((a, b) => Number(!!b.image_url) - Number(!!a.image_url) || Number(b.listed) - Number(a.listed) || a.name.localeCompare(b.name)),
  name: p => p.name,
  kinds: p => (p.type ? [{ key: p.type, label: typeName(p.type), icon: getLocationTypeIcon(p.type), color: getLocationTypeColor(p.type) }] : []),
  words: p => (p.type ? typeName(p.type) : ''),
  orders: { kind: (a, b) => typeName(a.type ?? '~').localeCompare(typeName(b.type ?? '~')) },
})
const hubList = useGrowingList({ key: 'hubs', own: true, items: () => world.books, name: b => b.name })
const rows = computed(() => places.view === 'list' && places.long)
/** Once something is searched or filtered, everything it found is worth showing */
const shops = computed(() => (allPlaces.value || places.active ? places.shown : places.shown.slice(0, rows.value ? 30 : 14)))

const adding = ref(false)
const notHubs = computed(() => story.locations.filter(l => !world.books.some(b => b.home_id === l.id)))
async function addHub(place: number | null) {
  if (!place) return
  adding.value = false
  const b = await $fetch<{ id: number }>('/api/roster/books', { method: 'POST', body: { campaignId: campaignId.value, home_id: place } })
  await world.reload()
  pick(b.id)
}
const removing = ref(false)
async function remove() {
  if (!removing.value) {
    removing.value = true
    return
  }
  await $fetch(`/api/roster/books/${open.value!.id}` as string, { method: 'DELETE' })
  await world.reload()
  router.replace({ query: {} })
}

const allPeople = ref(false)
watch(() => open.value?.id, () => {
  allPlaces.value = false
  places.clear()
  removing.value = false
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
.about {
  max-width: 720px;
  margin: -6px 0 18px;
  opacity: 0.75;
}
.slim {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}
.slim__all,
.slim__hub {
  display: flex;
  gap: 9px;
  align-items: center;
  height: 44px;
  font-weight: 650;
  cursor: pointer;
  background: rgb(var(--v-theme-surface));
  border-radius: 11px;
}
.slim__all {
  justify-content: center;
  width: 44px;
}
.slim__hub {
  padding: 4px 13px 4px 4px;
}
.slim__hub img,
.slim__none {
  display: grid;
  width: 54px;
  height: 36px;
  color: var(--book);
  object-fit: cover;
  border-radius: 8px;
  place-items: center;
}
.slim__hub:hover,
.slim__hub:focus-visible,
.slim__all:hover,
.slim__all:focus-visible {
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.4);
}
.slim__hub--open,
.slim__hub--open:hover {
  background: color-mix(in srgb, var(--book) 22%, rgb(var(--v-theme-surface)));
  box-shadow: 0 0 0 2px var(--book);
}
.hubs {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 16px;
  margin-bottom: 26px;
}
.hub {
  position: relative;
  max-width: 420px;
  height: 210px;
  overflow: hidden;
  text-align: left;
  border-radius: 16px;
  background: color-mix(in srgb, var(--book) 22%, rgb(var(--v-theme-surface)));
  cursor: pointer;
  transition: box-shadow 0.15s;
}
.hub:hover,
.hub:focus-visible {
  box-shadow: 0 0 0 2px var(--book);
}
.hub__pic {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hub__pic--none {
  display: grid;
  place-items: center;
  padding-bottom: 60px;
  color: var(--book);
}
.hub__here {
  position: absolute;
  top: 10px;
  left: 10px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px 3px 6px;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  border-radius: 14px;
  background: #23704f;
}
.hub__foot {
  position: absolute;
  inset: auto 0 0;
  padding: 34px 14px 10px;
  color: #fff;
  background: linear-gradient(transparent, rgba(10, 12, 20, 0.86) 55%);
}
.hub__name {
  display: block;
  font-size: 21px;
  font-weight: 750;
  line-height: 1.2;
}
.hub__counts {
  display: flex;
  gap: 14px;
  margin-top: 4px;
  font-size: 14px;
  opacity: 0.9;
}
.hub__counts span {
  display: flex;
  align-items: center;
  gap: 4px;
}
.now {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 10px;
}
.now h2 {
  font-size: 24px;
}
.inside {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}
.inside--rows {
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 4px 12px;
}
.inside--rows .inside__more {
  min-height: 44px;
}
.inside__more {
  min-height: 60px;
  font-weight: 700;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.25);
  border-radius: 12px;
  cursor: pointer;
}
.faces {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 10px;
}
.pages {
  columns: 380px;
  column-gap: 14px;
}
.page {
  margin-bottom: 14px;
  padding: 12px 14px;
  break-inside: avoid;
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.page--map {
  padding: 0;
  overflow: hidden;
}
.page--map img {
  display: block;
  width: 100%;
}
.page header {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  margin-bottom: 8px;
}
.page header .v-icon {
  color: var(--book);
}
.page h3 {
  flex: 1;
  font-size: 17px;
}
.page h4 {
  margin-bottom: 8px;
  font-size: 13px;
  opacity: 0.75;
}
.page__none {
  margin: 0;
  text-align: left;
  opacity: 0.65;
}
.thread {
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
.thread--tie {
  align-items: flex-start;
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
