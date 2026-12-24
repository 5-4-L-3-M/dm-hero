<template>
  <ul class="effects"><li v-for="(e, i) in effects" :key="i"><SharedFormattedInline :parts="e" /></li></ul>
</template>

<script setup lang="ts">
import { parseInline } from '~/utils/formattedText'
import { decorate } from '~/utils/gameTerms'

/** What a condition does, one effect per line instead of a paragraph */
const props = defineProps<{ text: string }>()
const effects = computed(() => props.text.split(/(?<=[.;])\s+/).map(e => e.replace(/[.;]$/, '').trim()).filter(Boolean)
  .map(e => decorate(parseInline(e[0]!.toUpperCase() + e.slice(1)), { match: null, find: new Map() }, new Set(), undefined, true)))
</script>

<style scoped>
.effects {
  padding: 0;
  list-style: none;
}
.effects li {
  padding: 4px 0;
  line-height: 1.4;
}
.effects li + li {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
</style>
