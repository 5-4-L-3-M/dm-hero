<template>
  <!-- A chair for a short rest, the campfire for a long one. The parent fills it in with --rest-fill -->
  <svg v-if="kind === 'short'" viewBox="0 0 56 48" aria-hidden="true">
    <path d="M18 27 V9 a5 5 0 0 1 5 -5 H33 a5 5 0 0 1 5 5 V27 Z M14 27 H42 V33 H14 Z" class="fill" />
    <path d="M17 33 V45 M39 33 V45 M17 39 H39 M24 11 V21 M32 11 V21" class="line" />
  </svg>
  <svg v-else viewBox="0 0 56 48" aria-hidden="true">
    <path d="M28 4 C31 12 40 16 39 27 C38 35 33 38 28 38 C23 38 18 35 17 27 C17 21 21 19 22 13 C25 15 26 17 26 20 C29 16 29 10 28 4 Z" class="fill" />
    <path d="M28 25 C31 28 32 30 32 33 C32 36 30 38 28 38 C26 38 24 36 24 33 C24 30 27 29 28 25 Z M8 45 L46 36 M10 36 L48 45" class="line" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ kind: 'short' | 'long' }>()
</script>

<style scoped>
.line,
.fill {
  stroke: rgba(var(--v-theme-on-surface), 0.6);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.line {
  fill: none;
}
.fill {
  fill: var(--rest-fill, transparent);
  transition: fill 0.3s;
}
</style>
