<template>
  <!-- Burns down a step for every session without a scene of theirs -->
  <svg viewBox="0 0 20 52" width="20" height="52" aria-hidden="true" :class="{ unlit: since === null }">
    <path v-if="left && since !== null" :d="`M10 ${40 - left * 7 - 11}c4 5 4 9 0 9s-4-4 0-9z`" class="flame" />
    <rect x="5" :y="44 - left * 7 - 4" width="10" :height="left * 7 + 4" rx="2" :style="{ fill: color }" />
    <rect x="1" y="44" width="18" height="4" rx="2" class="dish" />
  </svg>
</template>

<script setup lang="ts">
import { CANDLE_STEPS, candleLeft } from '~~/types/tonight'

/** since = sessions since their last moment, null = none written down yet */
const props = defineProps<{ since: number | null, color: string }>()
const left = computed(() => (props.since === null ? CANDLE_STEPS : candleLeft(props.since)))
</script>

<style scoped>
.flame {
  fill: #ffb03a;
}
.unlit {
  opacity: 0.35;
}
.dish {
  fill: rgba(var(--v-theme-on-surface), 0.35);
}
</style>
