<template>
  <div class="who" :class="{ 'who--wide': wide }">
    <a v-if="image" :href="`/uploads/${image}`" target="_blank" rel="noopener" class="who__pic"><img :src="`/uploads/${image}`" :alt="name" /></a>
    <div class="who__side">
      <div v-if="facts.line" class="who__line">{{ facts.line }}</div>
      <SharedBigNumbers :numbers="facts.numbers" />
      <div v-if="$slots.default" class="who__pills"><slot /></div>
      <SharedFacts :facts="facts.marks" />
      <SharedFacts :facts="facts.facts" class="who__quiet" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { EntityFacts } from '~/composables/useEntityFacts'

/** The top of an entry, in three levels: big numbers for play, one plain line, then the quiet rest. The slot is for pills you can click. */
defineProps<{ name: string, image?: string | null, facts: EntityFacts, /** The picture runs across, words below (places) */ wide?: boolean }>()
</script>

<style scoped>
.who {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  margin-bottom: 14px;
  container-type: inline-size;
}
.who--wide {
  flex-direction: column;
  gap: 10px;
}
.who__pic {
  flex: 0 0 36%;
  max-width: 190px;
}
.who__pic img {
  display: block;
  width: 100%;
  max-height: 250px;
  object-fit: cover;
  object-position: top;
  border-radius: 10px;
}
.who--wide .who__pic {
  width: 100%;
  max-width: none;
}
.who__side {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.who__line {
  font-size: 16.5px;
  font-weight: 600;
  line-height: 1.35;
}
.who__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.who__quiet {
  color: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 78%, transparent);
}
</style>
