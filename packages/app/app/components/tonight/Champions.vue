<template>
  <div class="champs" :style="{ '--n': list.length }">
    <v-menu v-for="c in list" :key="c.id" v-model="cards[c.id]" open-on-hover :open-on-click="false" :open-delay="120" :close-delay="180" :close-on-content-click="false" location="bottom" offset="8">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare champ" :class="{ 'champ--scene': c.scenes.length, 'champ--none': c.nothing }" :aria-label="`${c.first}: ${c.plan}`" @click="openChampion(c)">
          <span class="champ__face"><img v-if="c.image_url" :src="`/uploads/${c.image_url}`" alt="" /><template v-else>{{ c.first[0] }}</template></span>
          <strong>{{ c.first }}</strong>
          <span class="champ__count">
            <span v-if="c.scenes.length" class="champ__scenes"><v-icon size="15">mdi-movie-open</v-icon>{{ c.scenes.length }}</span>
            <span v-if="c.ideas.length"><v-icon size="15">mdi-lightbulb-outline</v-icon>{{ c.ideas.length }}</span>
            <span v-if="c.nothing">{{ $t('tonight.champions.nothing') }}</span>
          </span>
        </button>
      </template>
      <div class="pop">
        <div class="pop__head">
          <img v-if="c.image_url" :src="`/uploads/${c.image_url}`" alt="" />
          <span><b>{{ c.first }}</b><small>{{ c.plan }}</small><small>{{ c.last }}</small></span>
        </div>
        <button v-for="b in c.scenes" :key="b.id" type="button" class="bare pop__line" @click="openScene(c, b)">
          <span class="pop__pic"><img v-if="lookOf(b).image" :src="`/uploads/${lookOf(b).image}`" alt="" /><v-icon v-else size="20">{{ BEAT_KIND_ICONS[b.kind] }}</v-icon></span>
          <span class="pop__text"><b>{{ lookOf(b).title }}</b><small v-if="lookOf(b).note">{{ lookOf(b).note }}</small></span>
          <v-icon size="18" class="pop__go">mdi-chevron-right</v-icon>
        </button>
        <hr v-if="c.scenes.length && c.ideas.length" />
        <button v-for="b in c.ideas" :key="b.id" type="button" class="bare pop__line" @click="openScene(c, b)">
          <v-icon size="19" class="pop__idea">mdi-lightbulb-outline</v-icon>
          <span class="pop__text">{{ lookOf(b).title }}</span>
          <v-icon size="18" class="pop__go">mdi-chevron-right</v-icon>
        </button>
      </div>
    </v-menu>

    <!-- The scene that was clicked, in the side tab -->
    <SharedSidePage v-if="beat" :model-value="true" :title="lookOf(beat).title" icon="mdi-movie-open" @update:model-value="closeScene">
      <RunScene :beat="beat" :quest="cluster?.title" :color="tone('#edb565')" :before="around[at - 1]" :after="around[at + 1]" alone class="px-3 pb-6" @go="openId = $event" @played="play.played(beat)" />
    </SharedSidePage>
    <v-snackbar v-model="play.undoOpen.value" :timeout="8000" location="bottom">
      {{ $t('tonight.scenes.off', { title: play.last.value?.title ?? '' }) }}
      <template #actions><v-btn color="primary" variant="text" @click="play.undo">{{ $t('story.run.undo') }}</v-btn></template>
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import RunScene from '~/components/dashboard/board/RunScene.vue'
import { PAGE_KEY } from '~/stores/entityTabs'
import { BEAT_KIND_ICONS, type StoryBeat } from '~~/types/story'

/** Who has something coming tonight: a glowing ring for a scene, a dashed one for ideas only, faded for nothing yet */
const spotlight = useSpotlight()
type Champion = typeof spotlight.value[number]
const party = usePartyStore()
const story = useStoryBoardStore()
const tabs = useEntityTabsStore()
const play = usePlayScene()
const tone = useThemeTone()
const openEntry = useOpenEntry()
const { lookOf } = useSceneLook()

// The same order as the party bar
const list = computed(() => {
  const at = (id: number) => (party.party.findIndex(p => p.id === id) + 1) || 99
  return [...spotlight.value].sort((a, b) => at(a.id) - at(b.id))
})
const cards = ref<Record<number, boolean>>({})
function openChampion(c: Champion) {
  cards.value[c.id] = false
  openEntry('Player', c.id, c.name)
}

const openId = ref<number | null>(null)
const whose = ref<number | null>(null)
const around = computed(() => {
  const c = spotlight.value.find(x => x.id === whose.value)
  return c ? [...c.scenes, ...c.ideas] : []
})
const beat = computed(() => story.tray.find(b => b.id === openId.value) ?? null)
const at = computed(() => around.value.findIndex(b => b.id === openId.value))
const cluster = computed(() => story.board?.clusters.find(c => c.id === beat.value?.cluster_id))
function openScene(c: Champion, b: StoryBeat) {
  cards.value[c.id] = false
  whose.value = c.id
  openId.value = b.id
  tabs.activate(PAGE_KEY)
}
function closeScene(on: boolean) {
  if (!on) openId.value = null
}
</script>

<style scoped>
.champs {
  --gold: #edb565;
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 4px;
  container-type: inline-size;
}
.v-theme--light .champs {
  --gold: #a96c12;
}
.champ {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 6px;
  min-width: 0;
  padding: 10px 2px 8px;
  border-radius: 14px;
  line-height: 1.2;
}
.champ:hover,
.champ:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.champ__face {
  display: grid;
  place-items: center;
  width: min(76px, 100% - 6px);
  aspect-ratio: 1;
  padding: 3px;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 50%;
  font-size: 20px;
  font-weight: 700;
}
.champ__face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
  border-radius: 50%;
}
.champ--scene .champ__face {
  border: 3px solid var(--gold);
  box-shadow: 0 0 16px 1px color-mix(in srgb, var(--gold) 50%, transparent);
}
.champ--none {
  opacity: 0.5;
}
.champ--none .champ__face {
  border-color: transparent;
}
.champ--none .champ__face img {
  filter: grayscale(0.8);
}
.champ strong {
  max-width: 100%;
  font-size: 14.5px;
  overflow-wrap: anywhere;
}
.champ__count {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0 8px;
  font-size: 13px;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.champ__count .v-icon {
  margin-right: 3px;
}
.champ__scenes {
  font-weight: 700;
  color: var(--gold);
}
@container (max-width: 480px) {
  .champ strong,
  .champ__count {
    font-size: 12px;
  }
  .champ__count {
    gap: 0 5px;
  }
}
.pop {
  width: 330px;
  max-width: 90vw;
  padding: 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 16px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}
.pop__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 6px;
  line-height: 1.3;
}
.pop__head img {
  width: 48px;
  height: 48px;
  object-fit: cover;
  object-position: top;
  border-radius: 50%;
}
.pop__head b {
  font-size: 16px;
}
.pop small {
  display: block;
  font-size: 12.5px;
  opacity: 0.7;
}
.pop__line {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 38px;
  padding: 5px 6px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.3;
  text-align: left;
}
.pop__line:hover,
.pop__line:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.pop__pic {
  display: grid;
  flex: none;
  place-items: center;
  width: 62px;
  height: 42px;
  overflow: hidden;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.pop__pic img {
  width: 100%;
  height: 42px;
  object-fit: cover;
}
.pop__text {
  flex: 1;
  min-width: 0;
}
.pop__go,
.pop__idea {
  opacity: 0.6;
}
.pop hr {
  margin: 6px 4px;
  border: 0;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
</style>
