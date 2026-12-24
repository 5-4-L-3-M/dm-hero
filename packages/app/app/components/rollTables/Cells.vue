<template>
  <div class="cells">
    <div v-for="(c, i) in cells" :key="i" :class="{ aloud: c.aloud, note: i > 0 && !c.aloud }">
      <v-icon v-if="c.aloud" size="16" class="aloud__mark">mdi-format-quote-open</v-icon>
      <span v-if="c.word" class="verdict" :style="{ '--v': tone(TRUTH_COLORS[c.truth!]) }">{{ c.word }}</span>
      <SharedFormattedInline v-if="c.text" :parts="c.parts" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { cellsOf, readCell, type RollTableRow } from '~~/types/rollTable'
import { parseInline } from '~/utils/formattedText'
import { decorate } from '~/utils/gameTerms'
import { TRUTH_COLORS } from '~/utils/rollColors'

/** One result: what's said at the table stands out, what's for the DM sits quietly under it */
const props = defineProps<{ row: Pick<RollTableRow, 'result'> }>()
const tone = useThemeTone()
const names = useNameIndex()
const cells = computed(() => {
  const seen = new Set<number>()
  return cellsOf(props.row.result).filter(Boolean).map((raw) => {
    const c = readCell(raw)
    return { ...c, word: c.truth ? raw.slice(0, c.truth.length) : '', parts: decorate(parseInline(c.text), names.value, seen) }
  })
})
</script>

<style scoped>
.cells > div {
  line-height: 1.45;
  white-space: pre-line;
}
.cells > div + div {
  margin-top: 4px;
}
.aloud {
  position: relative;
  padding-left: 20px;
}
.aloud__mark {
  position: absolute;
  top: 2px;
  left: 0;
  color: var(--ab);
}
.note {
  font-size: 0.9em;
  opacity: 0.78;
}
.verdict {
  margin-right: 6px;
  padding: 0 8px 1px;
  font-weight: 700;
  border-radius: 8px;
  color: color-mix(in srgb, var(--v) 70%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--v) 20%, transparent);
}
</style>
