<template>
  <!-- Little skies: quiet outlines that get painted, with their name on top, when you point at them -->
  <div class="skies">
    <button
      v-for="s in skies"
      :key="s.key"
      type="button"
      class="bare skies__one"
      :class="{ 'skies__one--on': picked === s.key }"
      :style="{ '--sky': tone(s.color) }"
      :aria-label="s.label"
      :aria-pressed="picked === s.key"
      @click="emit('pick', s.key)"
    >
      <span class="skies__pill">{{ s.label }}</span>
      <SharedSky :sky="s.sky" :color="s.color" :width="width" />
    </button>
    <slot />
  </div>
</template>

<script setup lang="ts">
import type { Look } from '~~/types/looks'

withDefaults(defineProps<{ skies: Array<Look & { label: string }>, picked?: string | null, width?: number }>(), { picked: null, width: 68 })
const emit = defineEmits<{ pick: [key: string] }>()
const tone = useThemeTone()
</script>

<style scoped>
.skies {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 10px;
  padding-top: 24px;
}
.skies__one {
  position: relative;
  cursor: pointer;
  border-radius: 9px;
  color: rgba(var(--v-theme-on-surface), 0.6);
  transition: color 0.2s, transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.skies__one:hover,
.skies__one:focus-visible,
.skies__one--on {
  --lit: 1;
  z-index: 1;
  color: rgb(var(--v-theme-on-surface));
}
.skies__one:hover {
  transform: scale(1.07);
}
.skies__one--on {
  outline: 2px solid var(--sky);
  outline-offset: 2px;
}
.skies__one:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.skies__pill {
  position: absolute;
  bottom: calc(100% + 4px);
  left: 50%;
  padding: 1px 9px;
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
  border-radius: 11px;
  color: rgb(var(--v-theme-on-surface));
  background: color-mix(in srgb, var(--sky) 45%, rgb(var(--v-theme-surface)));
  opacity: 0;
  transform: translate(-50%, 4px);
  transition: opacity 0.15s, transform 0.2s;
}
.skies__one:hover .skies__pill,
.skies__one:focus-visible .skies__pill,
.skies:not(:hover) .skies__one--on .skies__pill {
  opacity: 1;
  transform: translate(-50%, 0);
}
@media (prefers-reduced-motion: reduce) {
  .skies__one,
  .skies__pill {
    transition: none;
  }
}
</style>
