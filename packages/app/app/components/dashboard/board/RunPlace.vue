<template>
  <div class="spot" :class="{ 'spot--skipped': beat.skipped }">
    <button type="button" class="bare spot__open" :title="look.title === beat.title ? undefined : beat.title" @click="$emit('open')">
      <img v-if="look.image" class="spot__pic" :src="`/uploads/${look.image}`" alt="" loading="lazy" />
      <v-icon v-else size="30" class="spot__none">mdi-map-marker</v-icon>
      <span class="spot__faces">
        <img v-for="e in look.faces.slice(0, 3)" :key="e.id" :src="`/uploads/${e.image}`" :alt="e.name" :title="e.name" loading="lazy" />
      </span>
      <b>{{ look.title }}</b>
    </button>
    <RunMove :beat="beat" class="spot__move" />
  </div>
</template>

<script setup lang="ts">
import RunMove from './RunMove.vue'
import type { StoryBeat } from '~~/types/story'

/** A place to wander into: its picture, its name, and who is there. */
const props = defineProps<{ beat: StoryBeat }>()
defineEmits<{ open: [] }>()
const { lookOf } = useSceneLook()
const look = computed(() => lookOf(props.beat))
</script>

<style scoped>
.spot {
  position: relative;
  height: 96px;
  overflow: hidden;
  border-radius: 12px;
  color: #fff;
  background: #23252e;
}
.spot--skipped .spot__open {
  opacity: 0.4;
}
.spot__open {
  position: relative;
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 100%;
  padding: 8px 10px;
  text-align: left;
}
.spot__open::before {
  position: absolute;
  inset: 0;
  z-index: 1;
  content: '';
  background: linear-gradient(transparent 25%, rgba(8, 8, 14, 0.85));
}
.spot__pic {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.25s;
}
.spot:hover .spot__pic {
  transform: scale(1.05);
}
.spot__none {
  position: absolute;
  top: 18px;
  left: calc(50% - 15px);
  opacity: 0.45;
}
.spot b {
  position: relative;
  z-index: 2;
  display: -webkit-box;
  overflow: hidden;
  font-size: 0.8125rem;
  line-height: 1.2;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.spot--skipped b {
  text-decoration: line-through;
}
.spot__faces {
  position: absolute;
  top: 7px;
  left: 8px;
  z-index: 2;
  display: flex;
}
.spot__faces img {
  width: 26px;
  height: 26px;
  object-fit: cover;
  object-position: top;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  border-radius: 50%;
}
.spot__faces img + img {
  margin-left: -8px;
}
.spot__move {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 3;
  background: rgba(8, 8, 14, 0.6);
  opacity: 0;
}
.spot:hover .spot__move,
.spot__move:focus-visible,
.spot__move[aria-expanded='true'] {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .spot__pic {
    transition: none;
  }
}
</style>
