<template>
  <div class="colors">
    <button v-for="c in PIN_COLORS" :key="c" type="button" class="bare color" :class="{ 'color--on': (now ?? PIN_COLORS[0]) === c }" :style="{ background: c }" :aria-label="$t(`playerBoard.colors.${NAMES[c]}`)" :title="$t(`playerBoard.colors.${NAMES[c]}`)" :aria-pressed="(now ?? PIN_COLORS[0]) === c" @click="$emit('pick', c)" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import { PIN_COLORS } from '~~/types/player-board'

/** Colors for a pin or a string */
defineProps<{ now: string | null }>()
defineEmits<{ pick: [color: string] }>()
const NAMES: Record<typeof PIN_COLORS[number], string> = { '#cf3a32': 'red', '#e07b2e': 'orange', '#e3b32c': 'yellow', '#4f9a4a': 'green', '#3f7fc4': 'blue', '#8d5cc2': 'purple', '#efe9dc': 'white', '#2f3036': 'black' }
</script>

<style scoped>
.colors {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 12px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.16);
  border-radius: 12px;
}
.color {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.25);
}
.color:hover {
  transform: scale(1.12);
}
.color--on {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 4px rgb(var(--v-theme-primary));
}
</style>
