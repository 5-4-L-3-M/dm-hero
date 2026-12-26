<template>
  <span class="kind" :style="{ '--k': tone(BEAT_KIND_COLORS[kind]) }">
    <v-icon :size="size">{{ BEAT_KIND_ICONS[kind] }}</v-icon><span v-if="!short">{{ $t(`story.kind.${kind}`) }}</span>
    <v-tooltip activator="parent" location="top" max-width="260">{{ short ? $t(`story.kind.${kind}`) : $t(`story.kindHint.${kind}`) }}</v-tooltip>
  </span>
</template>

<script setup lang="ts">
import { BEAT_KIND_COLORS, BEAT_KIND_ICONS, type BeatKind } from '~~/types/story'

/** What sort of scene it is: its symbol in its own color, with the word beside it */
withDefaults(defineProps<{ kind: BeatKind, size?: number, /** Only the symbol, where there's no room */ short?: boolean }>(), { size: 16 })
const tone = useThemeTone()
</script>

<style scoped>
.kind {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--k);
}
</style>
