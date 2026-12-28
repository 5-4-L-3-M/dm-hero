<template>
  <span class="pips" :style="{ '--god': tone(color), '--s': `${size}px` }"><i v-for="p in 3" :key="p" :class="{ on: p <= n }" /></span>
</template>

<script setup lang="ts">
/** How strong a hold is: one, two or three dots filled */
withDefaults(defineProps<{ n: number, color: string, size?: number }>(), { size: 8 })
const tone = useThemeTone()
</script>

<style scoped>
.pips {
  display: inline-flex;
  flex-shrink: 0;
  gap: 3px;
}
.pips i {
  width: var(--s);
  height: var(--s);
  border-radius: 50%;
  border: 1.5px solid var(--god);
}
.pips .on {
  background: var(--god);
}
</style>
