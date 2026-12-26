<template>
  <div class="stories">
    <UiPageHeader :title="$t('story.wall.title')" icon="mdi-view-grid" color="#4f8fe0">
      <span class="switch" role="group" :aria-label="$t('story.wall.view')">
        <button v-for="v in VIEWS" :key="v.key" type="button" class="bare" :class="{ on: view === v.key }" :aria-pressed="view === v.key" :aria-label="$t(`story.wall.${v.key}`)" @click="view = v.key">
          <v-icon size="20">{{ v.icon }}</v-icon><v-tooltip activator="parent" location="bottom">{{ $t(`story.wall.${v.key}`) }}</v-tooltip>
        </button>
      </span>
      <v-text-field v-model="search" density="compact" variant="solo-filled" flat hide-details clearable rounded="pill" prepend-inner-icon="mdi-magnify" :placeholder="$t('story.wall.search')" class="find" />
      <v-chip v-if="book" closable color="primary" variant="tonal" prepend-icon="mdi-book-open-variant" @click:close="bookId = null">{{ book.name }}</v-chip>
      <v-menu :close-on-content-click="false">
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon size="small" variant="text" :color="filters ? 'primary' : undefined" :aria-label="$t('bigWorld.show.filter')"><v-badge :model-value="!!filters" :content="filters" color="primary"><v-icon>mdi-filter-variant</v-icon></v-badge></v-btn>
        </template>
        <v-card width="340" class="pa-4 d-flex flex-wrap ga-2" border elevation="8">
          <v-chip v-for="l in store.storylines" :key="l.id" size="small" :color="storylineColor(l)" :variant="lines.includes(l.id) ? 'flat' : 'tonal'" @click="lines = lines.includes(l.id) ? lines.filter(x => x !== l.id) : [...lines, l.id]">{{ l.name }}</v-chip>
          <v-chip v-if="store.settings.party_location_id" size="small" :variant="near ? 'flat' : 'tonal'" color="primary" prepend-icon="mdi-map-marker-radius" @click="near = !near">{{ $t('story.party.onlyNear') }}</v-chip>
          <v-btn v-if="filters" size="small" variant="text" @click="clear">{{ $t('bigWorld.show.clear') }}</v-btn>
        </v-card>
      </v-menu>
      <template #actions>
        <v-menu>
          <template #activator="{ props: menu }"><v-btn v-bind="menu" icon="mdi-dots-vertical" size="small" variant="text" :aria-label="$t('common.moreActions')" /></template>
          <v-list density="compact">
            <v-list-item prepend-icon="mdi-palette" :title="$t('story.storyline.manage')" @click="linesOpen = true" />
            <v-list-item prepend-icon="mdi-storefront-outline" :title="$t('story.places.title')" @click="placesOpen = true" />
            <v-list-item prepend-icon="mdi-archive-outline" :title="`${$t('story.archive.title')} (${archived})`" @click="archiveOpen = true" />
          </v-list>
        </v-menu>
        <v-btn color="primary" variant="flat" size="small" prepend-icon="mdi-plus" @click="newStory()">{{ $t('story.cluster.new') }}</v-btn>
      </template>
    </UiPageHeader>

    <div v-if="!store.clusters.length" class="text-center py-12 text-medium-emphasis">
      <v-icon size="56" class="mb-2">mdi-image-multiple-outline</v-icon>
      <div class="text-title-medium mb-1">{{ $t('story.empty.title') }}</div>
      <div class="text-body-medium">{{ $t('story.empty.text') }}</div>
    </div>

    <!-- Everything in play, as pictures -->
    <template v-else-if="view === 'wall'">
      <h2 v-if="sides.length" class="part part--main"><v-icon size="24">mdi-crown</v-icon>{{ $t('story.wall.main') }}<v-tooltip activator="parent" location="top start">{{ $t('story.wall.mainHint') }}</v-tooltip></h2>
      <div class="wall" :class="{ 'wall--main': sides.length }" @dragover.prevent>
        <StoryTile v-for="c in mains" :key="c.id" :cluster="c" :look="tileOf(c)!" :selected="opened === c.id" :main="sides.length > 0" @open="open(c)" @menu="menuAt(c, $event)" @drop-on="dropOn(c)" @side="store.updateCluster(c.id, { side: true })" />
      </div>
      <template v-if="sides.length">
        <h2 class="part"><v-icon size="22">mdi-compass-outline</v-icon>{{ $t('story.wall.sides') }}<v-tooltip activator="parent" location="top start">{{ $t('story.wall.sidesHint') }}</v-tooltip></h2>
        <div class="wall wall--side" @dragover.prevent>
          <StoryTile v-for="c in sides" :key="c.id" small :cluster="c" :look="tileOf(c)!" :selected="opened === c.id" @open="open(c)" @menu="menuAt(c, $event)" @drop-on="dropOn(c)" @side="store.updateCluster(c.id, { side: false })" />
        </div>
      </template>
    </template>

    <!-- The same by champion; dropping a story in a column makes it theirs -->
    <template v-else>
      <div class="champions" :style="{ '--n': columns.length }">
        <section v-for="p in columns" :key="p.id" class="champion" :class="{ 'champion--into': into === p.id }" :style="{ '--line': colorCss(p.color) }" @dragover="overColumn($event, p.id)" @dragleave="into = null" @drop.prevent="dropColumn(p)">
          <a role="button" tabindex="0" class="champion__face" @click="openEntry('Player', p.id, p.name)" @keydown.enter="openEntry('Player', p.id, p.name)"><StoryFace :entity="p" :size="104" /></a>
          <strong>{{ p.first }}</strong>
          <StoryTile v-for="c in p.stories" :key="c.id" small champion :cluster="c" :look="tileOf(c)!" :selected="opened === c.id" @open="open(c)" @menu="menuAt(c, $event)" @drop-on="dropOn(c)" />
          <button type="button" class="bare champion__add" :class="{ 'champion__add--big': !p.stories.length }" :aria-label="$t('story.wall.addFor', { name: p.first })" @click="newStory(p)"><v-icon :size="p.stories.length ? 20 : 30">mdi-plus</v-icon></button>
        </section>
      </div>
      <h2 class="world"><v-icon size="22">mdi-earth</v-icon>{{ $t('story.wall.world') }}</h2>
      <div class="champions" :style="{ '--n': Math.max(columns.length, 5) }">
        <StoryTile v-for="c in worldStories" :key="c.id" small champion :cluster="c" :look="tileOf(c)!" :selected="opened === c.id" @open="open(c)" @menu="menuAt(c, $event)" @drop-on="dropOn(c)" />
      </div>
    </template>

    <!-- What isn't in play stays closed until you want it -->
    <template v-if="store.clusters.length || store.ideas.length">
      <h2 class="part part--ideas"><v-icon size="22">mdi-lightbulb-on-outline</v-icon>{{ $t('story.sparks.title') }}<em>{{ sparks.length }}</em><v-tooltip activator="parent" location="top start">{{ $t('story.sparks.hint') }}</v-tooltip></h2>
      <StorySparks :beats="sparks" @edit="editBeat" @make-story="makeStory" />
    </template>
    <div v-if="store.clusters.length" class="piles">
      <StoryPile :label="$t('story.stage.simmer')" v-bind="STAGE_LOOKS.simmer" accepts="story" :count="on('simmer').length" :images="images('simmer')" :open="pile === 'simmer'" @toggle="toggle('simmer')" @drop-on="putDragged('simmer')" />
      <StoryPile :label="$t('story.stage.done')" v-bind="STAGE_LOOKS.done" accepts="story" :count="on('done').length" :images="images('done')" :open="pile === 'done'" @toggle="toggle('done')" @drop-on="putDragged('done')" />
    </div>
    <div v-if="pile" ref="pileBox" class="pile-in">
      <div class="champions" style="--n: 6">
        <StoryTile v-for="c in on(pile)" :key="c.id" small champion :cluster="c" :look="tileOf(c)!" :selected="opened === c.id" @open="open(c)" @menu="menuAt(c, $event)" @drop-on="dropOn(c)" />
      </div>
    </div>

    <StoryPanel :cluster-id="opened" @close="opened = null" @edit="editStory" @edit-beat="editBeat" @picture="picture" @menu="menuAt(current!, $event)" />

    <!-- One menu for every tile -->
    <v-menu v-model="menuOpen" :target="menuSpot">
      <v-list v-if="menuFor" density="compact" min-width="220">
        <v-list-item v-for="s in STORY_STAGES.filter(s => s !== tileOf(menuFor!)?.stage)" :key="s" :prepend-icon="STAGE_LOOKS[s].icon" :title="$t(`story.stageMove.${s}`)" @click="store.updateCluster(menuFor!.id, { stage: s })" />
        <v-list-item :prepend-icon="menuFor.side ? 'mdi-crown' : 'mdi-compass-outline'" :title="$t(menuFor.side ? 'story.wall.makeMain' : 'story.wall.makeSide')" @click="store.updateCluster(menuFor!.id, { side: !menuFor!.side })" />
        <v-list-item prepend-icon="mdi-weather-night" :title="tileOf(menuFor)?.tonight ? $t('story.map.outOfNext') : $t('story.map.intoNext')" @click="store.clusterToTray(menuFor!.id, !tileOf(menuFor!)?.tonight)" />
        <v-divider class="my-1" />
        <v-list-item prepend-icon="mdi-image-edit-outline" :title="$t('story.picture.title')" @click="picture(menuFor!)" />
        <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click="editStory(menuFor!)" />
        <v-list-item v-if="!menuFor.quest_id" prepend-icon="mdi-script-text-outline" :title="$t('story.quest.make')" @click="makeQuest(menuFor!)" />
        <v-divider class="my-1" />
        <v-list-item prepend-icon="mdi-archive-arrow-down-outline" :title="$t('story.archive.put')" @click="store.updateCluster(menuFor!.id, { archived: true })" />
        <v-list-item prepend-icon="mdi-delete" base-color="error" :title="$t('common.delete')" @click="deleting = menuFor; deleteOpen = true" />
      </v-list>
    </v-menu>

    <StoryBeatDialog v-model="beatOpen" :beat="beatEditing" />
    <StoryClusterDialog v-model="storyOpen" :cluster="storyEditing" :line-id="newLine" @created="opened = $event.id" />
    <StoryPicture v-model="pictureOpen" :cluster="pictureFor" />
    <StorylineManager v-model="linesOpen" />
    <StoryArchiveDialog v-model="archiveOpen" />
    <v-dialog v-model="placesOpen" max-width="560" scrollable>
      <v-card>
        <v-card-title>{{ $t('story.places.title') }}</v-card-title>
        <v-card-text><StoryPlaceKits /></v-card-text>
        <v-card-actions><v-spacer /><v-btn variant="text" @click="placesOpen = false">{{ $t('common.close') }}</v-btn></v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="deleteOpen" max-width="440">
      <v-card>
        <v-card-title>{{ $t('story.cluster.deleteTitle') }}</v-card-title>
        <v-card-text>{{ $t('story.cluster.deleteText', { name: deleting?.title ?? '' }) }}</v-card-text>
        <v-card-actions class="flex-wrap">
          <v-btn variant="text" @click="deleteOpen = false">{{ $t('common.cancel') }}</v-btn>
          <v-spacer />
          <v-btn variant="text" color="error" @click="remove(true)">{{ $t('story.cluster.deleteWithBeats') }}</v-btn>
          <v-btn variant="flat" color="error" @click="remove(false)">{{ $t('story.cluster.deleteKeepBeats') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import StoryBeatDialog from './StoryBeatDialog.vue'
import StoryClusterDialog from './StoryClusterDialog.vue'
import StorylineManager from './StorylineManager.vue'
import StoryArchiveDialog from './StoryArchiveDialog.vue'
import StoryPlaceKits from './StoryPlaceKits.vue'
import { STAGE_LOOKS } from '~/utils/storyStages'
import { STORY_STAGES, colorCss, storylineColor, type LinkedEntity, type StoryBeat, type StoryCluster, type StoryStage } from '~~/types/story'
import { clusterInBook } from '~~/types/bigWorld'

/** The story board as pictures: every story in play on one wall (or under its champion), the rest in closed piles. */
const store = useStoryBoardStore()
const world = useWorldStore()
const party = usePartyStore()
const openEntry = useOpenEntry()
const { tileOf } = useStoryTiles()
const drag = useStoryDrag()

const VIEWS = [{ key: 'wall', icon: 'mdi-view-grid' }, { key: 'champions', icon: 'mdi-account-group' }] as const
const view = useStoryPref<'wall' | 'champions'>('view', 'wall')

// --- what's shown ----------------------------------------------------------
const search = ref<string | null>('')
const lines = ref<number[]>([])
const near = ref(false)
const bookId = ref<number | null>(Number(useRoute().query.book) || null) // "See its scenes" on the Books page
const book = computed(() => world.books.find(b => b.id === bookId.value))
const filters = computed(() => lines.value.length + Number(near.value))
function clear() {
  lines.value = []
  near.value = false
}
const has = (s: string | null | undefined) => !!s?.toLowerCase().includes(search.value!.trim().toLowerCase())
function fits(c: StoryCluster) {
  const beats = store.beatsOf(c.id)
  if (lines.value.length && !lines.value.includes(c.storyline_id ?? 0)) return false
  if (near.value && ![c.location_id, ...beats.map(b => b.location_id)].some(id => id && store.nearby.has(id))) return false
  if (book.value && !clusterInBook(c, beats, book.value)) return false
  return !search.value?.trim() || has(c.title) || has(c.location_name) || beats.some(b => has(b.title)) || [...c.entities, ...beats.flatMap(b => b.entities)].some(e => has(e.name))
}
const shown = computed(() => store.clusters.filter(fits))
const on = (stage: StoryStage) => shown.value.filter(c => tileOf(c)?.stage === stage)
const images = (stage: StoryStage) => on(stage).map(c => tileOf(c)?.image).filter((x): x is string => !!x)
const mains = computed(() => on('wall').filter(c => !c.side))
const sides = computed(() => on('wall').filter(c => c.side))
const sparks = computed(() => store.ideas.filter(b => !search.value?.trim() || has(b.title) || b.entities.some(e => has(e.name))))

// --- by champion -------------------------------------------------------------
interface Column extends LinkedEntity { first: string, color: string, lineId: number | null, stories: StoryCluster[] }
/** In the same order as the party bar */
const champions = computed(() => {
  const at = (id: number) => (party.party.findIndex(x => x.id === id) + 1) || 99
  return [...store.players].sort((a, b) => at(a.id) - at(b.id))
})
const columns = computed<Column[]>(() => champions.value.map((p) => {
  const own = store.storylines.filter(l => l.player_id === p.id)
  return {
    ...p,
    first: p.name.split(' ')[0]!,
    color: own[0] ? storylineColor(own[0]) : 'primary',
    lineId: own[0]?.id ?? null,
    stories: shown.value.filter(c => own.some(l => l.id === c.storyline_id) && tileOf(c)?.stage !== 'done'),
  }
}))
const worldStories = computed(() => on('wall').filter(c => !columns.value.some(p => p.stories.some(s => s.id === c.id))))
/** Their own storyline; someone new gets one */
async function lineOf(p: Column) {
  if (p.lineId) return p.lineId
  const line = await store.addStoryline(p.first)
  await store.updateStoryline(line.id, { kind: 'champion', player_id: p.id })
  return line.id
}
const into = ref<number | null>(null)
function overColumn(e: DragEvent, id: number) {
  if (drag.value?.kind !== 'story') return
  e.preventDefault()
  into.value = id
}
async function dropColumn(p: Column) {
  into.value = null
  const id = drag.value?.kind === 'story' ? drag.value.id : null
  if (id && !p.stories.some(c => c.id === id)) await store.updateCluster(id, { storyline_id: await lineOf(p) })
}

// --- dragging ------------------------------------------------------------------
/** A loose scene goes into the story; another story takes this one's place */
async function dropOn(target: StoryCluster) {
  const d = drag.value
  drag.value = null
  if (!d) return
  if (d.kind === 'scene') return void await store.updateBeat(d.id, { cluster_id: target.id })
  const moved = store.clusters.find(c => c.id === d.id)
  if (!moved) return
  const changes: Partial<StoryCluster> = {}
  const stage = tileOf(target)!.stage
  if (tileOf(moved)!.stage !== stage) changes.stage = stage
  if (view.value === 'wall' && !moved.side !== !target.side) changes.side = !!target.side
  // Under a champion the column decides whose it is
  if (view.value === 'champions' && columns.value.some(p => p.stories.includes(target)) && moved.storyline_id !== target.storyline_id) changes.storyline_id = target.storyline_id
  const ids = store.clusters.map(c => c.id)
  const forward = ids.indexOf(moved.id) < ids.indexOf(target.id)
  const rest = ids.filter(id => id !== moved.id)
  rest.splice(rest.indexOf(target.id) + Number(forward), 0, moved.id)
  if (Object.keys(changes).length) await store.updateCluster(moved.id, changes)
  await store.saveOrder({ clusters: rest })
}
async function putDragged(stage: StoryStage) {
  const d = drag.value
  drag.value = null
  if (d?.kind === 'story') await store.updateCluster(d.id, { stage })
}

// --- piles ------------------------------------------------------------------------
type Pile = 'simmer' | 'done'
const pile = ref<Pile | null>(null)
const pileBox = ref<HTMLElement | null>(null)
async function toggle(p: Pile) {
  pile.value = pile.value === p ? null : p
  await nextTick()
  pileBox.value?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

// --- opening and changing -----------------------------------------------------------
const opened = ref<number | null>(null)
const current = computed(() => store.clusters.find(c => c.id === opened.value))
const open = (c: StoryCluster) => (opened.value = opened.value === c.id ? null : c.id)

const menuOpen = ref(false)
const menuFor = ref<StoryCluster | null>(null)
const menuSpot = ref<[number, number]>([0, 0])
function menuAt(c: StoryCluster, e: MouseEvent) {
  menuFor.value = c
  menuSpot.value = [e.clientX, e.clientY]
  menuOpen.value = true
}

const storyOpen = ref(false)
const storyEditing = ref<StoryCluster | null>(null)
const newLine = ref<number | null>(null)
function editStory(c: StoryCluster) {
  storyEditing.value = c
  storyOpen.value = true
}
async function newStory(p?: Column) {
  newLine.value = p ? await lineOf(p) : null
  storyEditing.value = null
  storyOpen.value = true
}
/** The party now knows about it: a quest with the same name, a rumor until something here is played */
async function makeQuest(c: StoryCluster) {
  const q = await store.saveQuest(null, { name: c.title, description: c.notes, status: 'rumor' })
  await store.updateCluster(c.id, { quest_id: q.id })
}
async function makeStory(b: StoryBeat) {
  const c = await store.addCluster({ title: b.title, stage: 'wall', location_id: b.location_id })
  await store.updateBeat(b.id, { cluster_id: c.id })
  opened.value = c.id
}

const beatOpen = ref(false)
const beatEditing = ref<StoryBeat | null>(null)
function editBeat(b: StoryBeat) {
  beatEditing.value = b
  beatOpen.value = true
}

const pictureOpen = ref(false)
const pictureId = ref<number | null>(null)
const pictureFor = computed(() => store.clusters.find(c => c.id === pictureId.value) ?? null)
function picture(c: StoryCluster) {
  pictureId.value = c.id
  pictureOpen.value = true
}

const linesOpen = ref(false)
const archiveOpen = ref(false)
const placesOpen = ref(false)
const archived = computed(() => store.archivedClusters.length + store.archivedBeats.length + store.quests.filter(q => q.archived).length)
const deleteOpen = ref(false)
const deleting = ref<StoryCluster | null>(null)
async function remove(withBeats: boolean) {
  deleteOpen.value = false
  if (deleting.value) await store.deleteCluster(deleting.value.id, withBeats)
}
</script>

<style scoped>
.switch {
  display: inline-flex;
  flex: none;
  gap: 2px;
  padding: 3px;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 99px;
}
.switch button {
  display: grid;
  place-items: center;
  width: 42px;
  height: 32px;
  cursor: pointer;
  border-radius: 99px;
  opacity: 0.7;
}
.switch .on {
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  opacity: 1;
}
.find {
  max-width: 260px;
}
.wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
  gap: 14px;
  padding: 6px 2px;
}
.wall--main {
  grid-template-columns: repeat(auto-fit, minmax(240px, 480px));
}
.wall--side {
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
}
.part {
  display: flex;
  gap: 9px;
  align-items: center;
  width: fit-content;
  margin: 26px 0 10px;
  font-size: 18px;
}
.part--main {
  margin-top: 6px;
  font-size: 20px;
  color: rgb(var(--v-theme-primary));
}
.part--ideas {
  color: #e3c04f;
}
.v-theme--light .part--ideas {
  color: #8a6a10;
}
.part em {
  font-size: 14px;
  font-style: normal;
  opacity: 0.7;
}
.champions {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}
.champion {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
  padding: 6px 4px;
  border-radius: 18px;
}
.champion--into {
  background: color-mix(in srgb, var(--line) 18%, transparent);
}
.champion > .tile {
  width: 100%;
}
.champion__face {
  display: flex;
  cursor: pointer;
  border-radius: 50%;
  box-shadow: 0 0 0 4px var(--line);
}
.champion strong {
  font-size: 17px;
}
.champion__add {
  display: grid;
  place-items: center;
  width: 100%;
  height: 34px;
  cursor: pointer;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.2);
  border-radius: 14px;
  opacity: 0.55;
}
.champion__add--big {
  height: auto;
  aspect-ratio: 1.5;
}
.champion__add:hover {
  border-color: var(--line);
  opacity: 1;
}
.world {
  display: flex;
  gap: 9px;
  align-items: center;
  margin: 24px 0 12px;
  font-size: 18px;
}
.piles {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 26px;
  margin-top: 26px;
}
.pile-in {
  margin-top: 14px;
  padding-bottom: 30px;
}
@media (max-width: 1100px) {
  .champions {
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  }
}
@media (max-width: 699.98px) {
  .wall,
  .champions {
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  }
}
</style>
