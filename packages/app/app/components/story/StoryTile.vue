<template>
  <article
    class="tile"
    :class="{ 'tile--small': small, 'tile--main': main, 'tile--open': selected, 'tile--into': over, 'tile--drag': drag?.kind === 'story' && drag.id === cluster.id }"
    :style="{ '--line': colorCss(look.color) }"
    draggable="true"
    @dragstart="start"
    @dragend="drag = null"
    @dragover="hover"
    @dragleave="over = false"
    @drop="drop"
    @contextmenu.prevent="$emit('menu', $event)"
  >
    <button type="button" class="bare tile__open" :aria-label="cluster.title" :aria-pressed="selected" @click="$emit('open')">
      <img v-if="look.image" :src="`/uploads/${look.image}`" alt="" loading="lazy" draggable="false" class="tile__image" :style="{ objectPosition: look.focus }" />
      <span v-else class="tile__blank"><v-icon size="46">mdi-image-filter-hdr</v-icon></span>
      <span class="tile__shade" />
      <span v-if="look.tonight" class="tile__tonight"><v-icon size="18">mdi-weather-night</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.wall.tonight') }}</v-tooltip></span>
      <span class="tile__foot">
        <span class="tile__name">{{ cluster.title }}</span>
        <!-- Only while resting on it: who's in it, a quest, scenes left -->
        <span v-if="!small" class="tile__marks">
          <span class="tile__faces"><StoryFace v-for="e in look.people.slice(0, 4)" :key="e.id" :entity="e" :size="34" /></span>
          <span v-if="cluster.quest_id" class="tile__mark tile__mark--quest"><v-icon size="19">mdi-script-text</v-icon></span>
          <span v-if="look.open" class="tile__mark"><v-icon size="19">mdi-movie-open-outline</v-icon>{{ look.open }}</span>
        </span>
      </span>
    </button>
    <button v-if="!champion" type="button" class="bare tile__side" :class="{ 'tile__side--icon': small }" :aria-label="$t(cluster.side ? 'story.wall.makeMain' : 'story.wall.makeSide')" @click.stop="$emit('side')">
      <v-icon size="17">{{ cluster.side ? 'mdi-crown' : 'mdi-compass-outline' }}</v-icon><span v-if="!small">{{ $t('story.wall.makeSide') }}</span>
      <v-tooltip v-if="small" activator="parent" location="top">{{ $t('story.wall.makeMain') }}</v-tooltip>
    </button>
    <button type="button" class="bare tile__more" :aria-label="$t('common.moreActions')" @click.stop="$emit('menu', $event)"><v-icon size="18">mdi-dots-horizontal</v-icon></button>
  </article>
</template>

<script setup lang="ts">
import { colorCss, type StoryCluster } from '~~/types/story'
import type { StoryTileData } from '~/composables/useStoryTiles'

/** One story as a picture. Quiet until you rest on it; one click opens it. */
const props = defineProps<{ cluster: StoryCluster, look: StoryTileData, small?: boolean, /** Big, with a gold edge */ main?: boolean, selected?: boolean, /** Under a champion: no main or side there */ champion?: boolean }>()
const emit = defineEmits<{ 'open': [], 'menu': [event: MouseEvent], 'drop-on': [], 'side': [] }>()

const drag = useStoryDrag()
const over = ref(false)
function start(e: DragEvent) {
  drag.value = { kind: 'story', id: props.cluster.id }
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}
function hover(e: DragEvent) {
  if (!drag.value || (drag.value.kind === 'story' && drag.value.id === props.cluster.id)) return
  e.preventDefault()
  over.value = true
}
function drop(e: DragEvent) {
  if (!over.value) return
  e.preventDefault()
  e.stopPropagation()
  over.value = false
  emit('drop-on')
}
</script>

<style scoped>
.tile {
  /* The dashboard's .tile is small with a fixed width: this one fills its place on the wall */
  width: 100%;
  padding: 0;
  position: relative;
  aspect-ratio: 1.03;
  overflow: hidden;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 16px;
  background: rgb(var(--v-theme-surface));
  transition: transform 0.16s, box-shadow 0.16s, border-color 0.16s;
}
.tile--small {
  aspect-ratio: 1.5;
}
.tile--main {
  aspect-ratio: 1.45;
  border: 2px solid rgb(var(--v-theme-primary));
}
.tile--main .tile__name {
  font-size: 21px;
}
.tile__open,
.tile__shade,
.tile__image,
.tile__blank {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.tile__open {
  cursor: pointer;
  text-align: left;
}
.tile__image {
  object-fit: cover;
  filter: saturate(0.75) brightness(0.85);
  transition: filter 0.16s;
}
.tile__blank {
  display: grid;
  place-items: center;
  padding-bottom: 20px;
  color: var(--line);
  background: color-mix(in srgb, var(--line) 22%, rgb(var(--v-theme-surface)));
}
/* The name sits on the picture, so it's light on dark in every theme */
.tile__shade {
  background: linear-gradient(transparent 50%, rgba(12, 13, 20, 0.9));
}
.tile__foot {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
  align-items: flex-start;
  padding: 12px 14px;
}
.tile__name {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  max-width: 100%;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.25;
  color: #fff;
  text-shadow: 0 1px 6px #000;
}
.tile--small .tile__name {
  font-size: 15px;
}
.tile__marks {
  display: none;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 34px;
  color: #fff;
}
.tile__faces {
  display: flex;
  flex: 1;
}
.tile__faces > * + * {
  margin-left: -9px;
}
.tile__mark {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  font-size: 15px;
  font-weight: 700;
}
.tile__mark--quest {
  color: #e8c65a;
}
.tile__tonight,
.tile__more {
  position: absolute;
  top: 10px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  color: #a9c8f5;
  background: rgba(14, 15, 24, 0.8);
  border-radius: 50%;
}
.tile__tonight {
  right: 10px;
}
.tile__more {
  left: 10px;
  color: #fff;
  cursor: pointer;
  opacity: 0;
}
.tile:hover,
.tile:focus-within,
.tile--open {
  z-index: 2;
  border-color: var(--line);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--line) 55%, transparent), 0 12px 28px rgba(0, 0, 0, 0.45);
}
.tile:hover {
  transform: scale(1.03);
}
.tile:hover .tile__image,
.tile--open .tile__image {
  filter: none;
}
.tile:hover .tile__marks,
.tile:focus-within .tile__marks {
  display: flex;
}
.tile__side {
  position: absolute;
  top: 10px;
  left: 46px;
  display: inline-flex;
  gap: 6px;
  align-items: center;
  height: 30px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  cursor: pointer;
  background: rgba(14, 15, 24, 0.85);
  border-radius: 15px;
  opacity: 0;
}
.tile__side--icon {
  justify-content: center;
  width: 30px;
  padding: 0;
}
.tile:hover .tile__side,
.tile:focus-within .tile__side,
.tile:hover .tile__more,
.tile:focus-within .tile__more {
  opacity: 1;
}
.tile--drag {
  opacity: 0.35;
}
.tile--into {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: 0 0 0 4px rgb(var(--v-theme-primary));
}
@media (hover: none) {
  .tile__more {
    opacity: 0.85;
  }
}
@media (prefers-reduced-motion: reduce) {
  .tile:hover {
    transform: none;
  }
}
</style>
