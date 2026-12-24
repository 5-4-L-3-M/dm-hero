<template>
  <span class="who" :class="{ 'who--far': far }" draggable="true" @dragstart="lift">
    <SharedFace :id="person.id" :name="person.name" :image="story.entityById(person.id)?.image_url" :size="far ? 40 : size" :ring="far ? undefined : npcStatusLook(status).color" :far="far" :type="person.type" />
    <button v-if="placeId" type="button" class="bare who__swap" :aria-label="$t(far ? 'tonight.places.toHere' : 'tonight.places.toConnected')" @click="store.setHere(blockId, placeId, person.id, !!far)">
      <v-icon size="15">{{ far ? 'mdi-map-marker-plus' : 'mdi-map-marker-off' }}</v-icon>
      <v-tooltip activator="parent" location="top">{{ $t(far ? 'tonight.places.toHere' : 'tonight.places.toConnected') }}</v-tooltip>
    </button>
    <v-tooltip v-if="far && why" activator="parent" location="top" max-width="280">{{ why }}</v-tooltip>
  </span>
</template>

<script setup lang="ts">
import { npcStatusLook } from '~/utils/npc-icons'
import type { LinkedEntity } from '~~/types/story'

/** Someone on a place: bright and big when they're there, small and faded when they're only part of it. Drag onto another place to move them. */
const props = withDefaults(defineProps<{ person: LinkedEntity, blockId: number, placeId: number | null, far?: boolean, size?: number, /** How they're connected */ why?: string }>(), { size: 52, why: '' })
const story = useStoryBoardStore()
const store = useTonightStore()
const hover = useHoverCardStore()
const status = computed(() => story.entityById(props.person.id)?.status ?? 'alive')
function lift(e: DragEvent) {
  hover.out()
  e.dataTransfer?.setData('application/x-person', String(props.person.id))
}
</script>

<style scoped>
.who {
  position: relative;
  cursor: grab;
}
.who__swap {
  position: absolute;
  top: -5px;
  right: -1px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border-radius: 50%;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.5);
  opacity: 0;
  transition: opacity 0.12s;
}
.who:hover .who__swap,
.who__swap:focus-visible {
  opacity: 1;
}
</style>
