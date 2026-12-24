<template>
  <span class="face" :style="{ width: `${size}px`, height: `${size}px` }">
    <img v-if="entity.image_url" :src="`/uploads/${entity.image_url}`" alt="" loading="lazy" draggable="false" />
    <span v-else class="face__letter">{{ entity.name[0] }}</span>
    <v-tooltip activator="parent" location="top">{{ entity.name }}</v-tooltip>
  </span>
</template>

<script setup lang="ts">
import type { LinkedEntity } from '~~/types/story'

/** A round portrait, zoomed in on the face */
withDefaults(defineProps<{ entity: LinkedEntity, size?: number }>(), { size: 40 })
</script>

<style scoped>
.face {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  overflow: hidden;
  background: rgb(var(--v-theme-surface-variant));
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
}
.face img {
  position: absolute;
  top: -4%;
  left: -20%;
  width: 140%;
  height: 140%;
  max-width: none;
  object-fit: cover;
  object-position: 50% 0;
}
.face__letter {
  font-weight: 700;
}
</style>
