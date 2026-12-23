<template>
  <span class="symbol" :class="{ 'symbol--lit': lit }" :style="{ 'width': `${size}px`, 'height': `${size}px`, '--god': god ? tone(god.color) : undefined }">
    <img v-if="god?.image_url" :src="`/uploads/${god.image_url}`" alt="" />
    <SharedGameIcon v-else-if="god" :name="god.icon" :size="Math.round(size * 0.66)" />
    <v-icon v-else :size="Math.round(size * 0.6)">mdi-help</v-icon>
  </span>
</template>

<script setup lang="ts">
import type { God } from '~~/types/champions'

/** A god's symbol in their color: a quiet outline, filled in when lit */
withDefaults(defineProps<{ god: Pick<God, 'color' | 'icon' | 'image_url'> | null, size?: number, lit?: boolean }>(), { size: 32 })
const tone = useThemeTone()
</script>

<style scoped>
.symbol {
  --god: rgba(var(--v-theme-on-surface), 0.5);
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--god) 60%, transparent);
  color: var(--god);
  background: rgb(var(--v-theme-surface));
  transition: background 0.2s, color 0.2s;
}
.symbol img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: grayscale(1);
  opacity: 0.5;
  transition: filter 0.2s, opacity 0.2s;
}
.symbol--lit {
  border-color: var(--god);
  color: rgb(var(--v-theme-surface));
  background: var(--god);
}
.symbol--lit img {
  filter: none;
  opacity: 1;
}
</style>
