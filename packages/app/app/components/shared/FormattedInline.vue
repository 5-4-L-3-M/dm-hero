<template>
  <template v-for="(p, i) in parts" :key="i">
    <SharedEntityLink
      v-if="p.link"
      :id="p.link.id"
      :type="p.link.type"
      :name="p.text || nameOf(p.link.type, p.link.id)"
      :class="{ 'font-weight-bold': p.bold }"
    />
    <SharedRuleName v-else-if="p.term?.rule" :rule="p.term.rule" :class="p.term.kind === 'condition' ? 'term' : { 'font-weight-bold': p.bold }" :style="{ '--term': tone(p.term.color) }"><v-icon v-if="p.term.kind === 'condition'" size="13">{{ p.term.icon }}</v-icon>{{ p.text }}</SharedRuleName>
    <span v-else-if="p.term" class="term" :style="{ '--term': tone(p.term.color) }"><v-icon v-if="p.term.icon" size="13">{{ p.term.icon }}</v-icon>{{ p.text }}</span>
    <strong v-else-if="p.bold">{{ p.text }}</strong>
    <template v-else>{{ p.text }}</template>
  </template>
</template>

<script setup lang="ts">
import type { InlinePart } from '~/utils/formattedText'

/** One line of FormattedText: plain, bold, entry links by name, and game terms as small pills. */
defineProps<{ parts: InlinePart[] }>()
const { nameOf } = useEntityNames()
const tone = useThemeTone()
</script>

<style scoped>
.term {
  padding: 0 6px 1px;
  font-size: 0.93em;
  font-weight: 700;
  white-space: nowrap;
  border-radius: 6px;
  color: color-mix(in srgb, var(--term) 72%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--term) 18%, transparent);
}
.term .v-icon {
  margin: -2px 3px 0 -2px;
}
</style>
