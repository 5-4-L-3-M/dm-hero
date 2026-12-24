<template>
  <Transition name="slide">
    <aside v-if="cluster && look" ref="root" class="panel" :style="{ '--line': colorCss(look.color), 'right': `${tabs.panelOpen ? tabs.panelWidth : 0}px` }">
      <header class="hero">
        <img v-if="look.image" :src="`/uploads/${look.image}`" alt="" :style="{ objectPosition: look.focus }" />
        <span class="hero__shade" />
        <div class="hero__tools">
          <button type="button" class="bare round" :aria-label="$t('story.picture.title')" @click="$emit('picture', cluster)"><v-icon size="18">mdi-image-edit-outline</v-icon><v-tooltip activator="parent" location="bottom">{{ $t('story.picture.title') }}</v-tooltip></button>
          <button type="button" class="bare round" :aria-label="$t('common.edit')" @click="$emit('edit', cluster)"><v-icon size="18">mdi-pencil</v-icon><v-tooltip activator="parent" location="bottom">{{ $t('common.edit') }}</v-tooltip></button>
          <button type="button" class="bare round" :aria-label="$t('common.moreActions')" @click="$emit('menu', $event)"><v-icon size="18">mdi-dots-horizontal</v-icon></button>
          <button type="button" class="bare round" :aria-label="$t('common.close')" @click="$emit('close')"><v-icon size="18">mdi-close</v-icon></button>
        </div>
        <h2>{{ cluster.title }}</h2>
      </header>

      <div class="panel__body">
        <!-- Who, where, which quest: one row -->
        <div v-if="people.length" class="faces">
          <a v-for="e in people" :key="e.id" role="button" tabindex="0" :aria-label="e.name" @click="openEntry(e.type, e.id, e.name)" @keydown.enter="openEntry(e.type, e.id, e.name)"><StoryFace :entity="e" :size="46" /></a>
        </div>
        <div class="pills">
          <span class="stage" role="group" :aria-label="$t('story.wall.stage')">
            <button v-for="s in STORY_STAGES" :key="s" type="button" class="bare" :class="{ on: look.stage === s }" :style="{ '--c': tone(STAGE_LOOKS[s].color) }" :aria-pressed="look.stage === s" :aria-label="$t(`story.stage.${s}`)" @click="store.updateCluster(cluster.id, { stage: s })">
              <v-icon size="18">{{ STAGE_LOOKS[s].icon }}</v-icon><span v-if="look.stage === s">{{ $t(`story.stage.${s}`) }}</span>
              <v-tooltip v-else activator="parent" location="top">{{ $t(`story.stage.${s}`) }}</v-tooltip>
            </button>
          </span>
          <v-chip v-if="cluster.location_name" size="small" variant="tonal" :color="kindColor('location')" prepend-icon="mdi-map-marker"><SharedEntityLink :id="cluster.location_id" type="Location" :name="cluster.location_name" /></v-chip>
          <v-chip v-if="cluster.quest_name" size="small" variant="tonal" :color="kindColor('quest')" prepend-icon="mdi-script-text"><SharedEntityLink :id="cluster.quest_id" type="quest" :name="cluster.quest_name" /></v-chip>
          <v-chip v-for="e in things" :key="e.id" size="small" variant="tonal" :color="kindColor(e.type)"><SharedEntityLink :id="e.id" :type="e.type" :name="e.name" /></v-chip>
          <span v-if="cluster.clock_size" class="d-inline-flex" :title="cluster.clock_label || $t('story.clock.title')"><ClockDial :size="cluster.clock_size" :filled="cluster.clock_filled ?? 0" :diameter="30" color="warning" @update:filled="store.updateCluster(cluster.id, { clock_filled: $event })" /></span>
          <SharedMark :id="cluster.id" target="cluster" />
        </div>

        <section v-for="s in sections" :key="s.key" class="part" :style="{ '--c': tone(s.color) }">
          <button type="button" class="bare part__head" :aria-expanded="isOpen(s.key)" @click="toggle(s.key)">
            <v-icon size="20">{{ s.icon }}</v-icon>{{ $t(`story.part.${s.key}`) }}<em v-if="s.beats">{{ s.beats.length }}</em>
            <v-spacer /><v-icon size="18">{{ isOpen(s.key) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
          </button>
          <div v-if="isOpen(s.key)" class="part__in">
            <SharedFormattedText v-if="!s.beats" :text="cluster.notes!" class="text-body-medium" />
            <StoryBeatList v-else :beats="s.beats" :cluster-id="cluster.id" plain @edit="$emit('edit-beat', $event)" @toggle-tray="store.updateBeat($event.id, { in_tray: $event.tray_order === null })" />
          </div>
        </section>
        <input v-model="fresh" class="bare add" :placeholder="$t('story.beat.quickAdd')" maxlength="200" @keydown.enter="add" />
      </div>
    </aside>
  </Transition>
</template>

<script setup lang="ts">
import StoryBeatList from './StoryBeatList.vue'
import ClockDial from './ClockDial.vue'
import { kindColor } from '~/utils/entityColors'
import { STAGE_LOOKS } from '~/utils/storyStages'
import { STORY_STAGES, colorCss, type StoryBeat, type StoryCluster } from '~~/types/story'

/** One story opened at the side: its picture, who's in it, and the scenes in folding parts. */
const props = defineProps<{ clusterId: number | null }>()
const emit = defineEmits<{
  'close': []
  'edit': [cluster: StoryCluster]
  'edit-beat': [beat: StoryBeat]
  'picture': [cluster: StoryCluster]
  'menu': [event: MouseEvent]
}>()
const store = useStoryBoardStore()
const tabs = useEntityTabsStore()
const openEntry = useOpenEntry()
const tone = useThemeTone()
const { tileOf } = useStoryTiles()

const cluster = computed(() => store.clusters.find(c => c.id === props.clusterId))
const look = computed(() => (cluster.value ? tileOf(cluster.value) : undefined))
const beats = computed(() => (cluster.value ? store.beatsOf(cluster.value.id) : []))
/** Everyone in it: linked to the story first, then whoever its scenes use */
const people = computed(() => {
  const own = cluster.value?.entities ?? []
  const ids = [...new Set([...own, ...(look.value?.people ?? []), ...beats.value.flatMap(b => b.entities)].filter(e => e.type === 'NPC' || e.type === 'Player').map(e => e.id))]
  return ids.map(id => store.entityById(id)).filter(e => !!e).slice(0, 14)
})
const things = computed(() => (cluster.value?.entities ?? []).filter(e => e.type !== 'NPC' && e.type !== 'Player' && e.id !== cluster.value!.location_id && e.id !== cluster.value!.quest_id))

const sections = computed(() => [
  { key: 'ready', icon: 'mdi-movie-open-outline', color: '#4f8fe0', beats: beats.value.filter(b => b.status === 'ready') },
  { key: 'ideas', icon: 'mdi-lightbulb-outline', color: '#e3c04f', beats: beats.value.filter(b => b.status === 'idea') },
  { key: 'played', icon: 'mdi-check-all', color: '#3fa777', beats: beats.value.filter(b => b.status === 'played') },
  { key: 'cut', icon: 'mdi-content-cut', color: '#8a94a0', beats: beats.value.filter(b => b.status === 'cut') },
  { key: 'notes', icon: 'mdi-text', color: '#9575cd', beats: undefined },
].filter(s => (s.beats ? s.beats.length : cluster.value?.notes)))
// What comes next is open; the rest waits folded
const flipped = ref<string[]>([])
watch(() => props.clusterId, () => (flipped.value = []))
const isOpen = (key: string) => flipped.value.includes(key) !== (key === (sections.value.some(s => s.key === 'ready') ? 'ready' : 'ideas'))
function toggle(key: string) {
  flipped.value = flipped.value.includes(key) ? flipped.value.filter(k => k !== key) : [...flipped.value, key]
}

const fresh = ref('')
async function add() {
  const title = fresh.value.trim()
  fresh.value = ''
  if (title && cluster.value) await store.addBeat({ title, cluster_id: cluster.value.id })
}

function onKey(e: KeyboardEvent) {
  // A dialog or menu on top closes first
  if (e.key === 'Escape' && props.clusterId && !document.querySelector('.v-overlay--active:not(.v-tooltip)')) emit('close')
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<style scoped>
.panel {
  position: fixed;
  top: var(--v-layout-top, 64px);
  bottom: 0;
  z-index: 900;
  width: 500px;
  max-width: 100vw;
  overflow-y: auto;
  background: rgb(var(--v-theme-background));
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  box-shadow: -18px 0 40px rgba(0, 0, 0, 0.35);
}
.hero {
  position: relative;
  height: 250px;
  background: color-mix(in srgb, var(--line) 30%, rgb(var(--v-theme-surface)));
  border-bottom: 3px solid var(--line);
}
.hero img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hero__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(rgba(12, 13, 20, 0.35), transparent 30%, transparent 50%, rgba(12, 13, 20, 0.92));
}
.hero h2 {
  position: absolute;
  right: 18px;
  bottom: 14px;
  left: 18px;
  font-size: 24px;
  font-weight: 700;
  line-height: 1.2;
  color: #fff;
  text-shadow: 0 1px 8px #000;
}
.hero__tools {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1;
  display: flex;
  gap: 6px;
}
.round {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  color: #fff;
  cursor: pointer;
  background: rgba(14, 15, 24, 0.72);
  border-radius: 50%;
}
.round:hover {
  background: rgba(14, 15, 24, 0.95);
}
.panel__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 18px 40px;
}
.faces {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.faces a {
  cursor: pointer;
  border-radius: 50%;
}
.faces a:hover {
  box-shadow: 0 0 0 2px var(--line);
}
.pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.stage {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  background: rgba(var(--v-theme-on-surface), 0.07);
  border-radius: 99px;
}
.stage button {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  height: 28px;
  padding: 0 8px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  border-radius: 99px;
  opacity: 0.6;
}
.stage button:hover {
  opacity: 1;
}
.stage .on {
  color: color-mix(in srgb, var(--c) 75%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--c) 24%, transparent);
  opacity: 1;
}
.part {
  overflow: hidden;
  background: color-mix(in srgb, var(--c) 8%, rgb(var(--v-theme-surface)));
  border-radius: 12px;
}
.part__head {
  display: flex;
  gap: 9px;
  align-items: center;
  width: 100%;
  padding: 10px 14px;
  font-weight: 700;
  color: color-mix(in srgb, var(--c) 72%, rgb(var(--v-theme-on-surface)));
  cursor: pointer;
}
.part__head:hover {
  background: color-mix(in srgb, var(--c) 12%, transparent);
}
.part__head em {
  padding: 0 9px;
  font-size: 13px;
  font-style: normal;
  background: color-mix(in srgb, var(--c) 22%, transparent);
  border-radius: 10px;
}
.part__in {
  padding: 2px 8px 10px;
}
.part__in > .text-body-medium {
  padding: 0 6px;
}
.add {
  padding: 10px 14px;
  border: 1.5px dashed rgba(var(--v-theme-on-surface), 0.22);
  border-radius: 12px;
}
.add:focus {
  border-color: rgb(var(--v-theme-primary));
  outline: none;
}
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.18s ease, opacity 0.18s;
}
.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateX(40px);
}
</style>
