<template>
  <div>
    <div v-if="columns?.length" class="chart__head">{{ columns.join(' · ') }}</div>
    <div v-for="(r, i) in rows" :key="r.id ?? i" class="step" :class="{ 'step--hit': hit === r || (hit?.id && hit.id === r.id), 'step--off': find?.trim() && !r.result.toLowerCase().includes(find.trim().toLowerCase()) && found }" :style="{ '--ab': stepColor(rowHeight(rows, r)) }">
      <span class="step__n">{{ r.min === r.max ? r.min : `${r.min}–${r.max}` }}</span>
      <RollTablesCells :row="r" class="step__text" />
      <v-btn v-if="starrable" :icon="r.starred ? 'mdi-star' : 'mdi-star-outline'" size="x-small" variant="text" class="step__star" :class="{ 'step__star--on': r.starred }" :color="r.starred ? 'amber' : undefined" :aria-pressed="!!r.starred" :aria-label="$t(r.starred ? 'rollTables.unstar' : 'rollTables.star')" :title="$t(r.starred ? 'rollTables.unstar' : 'rollTables.star')" @click="$emit('star', r)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { rowHeight, type RollTableRow } from '~~/types/rollTable'
import { stepColor } from '~/utils/rollColors'

/** The rows of a roll table: the number in its color from low to high, then what happens */
const props = defineProps<{ rows: RollTableRow[], columns?: string[], hit?: RollTableRow | null, starrable?: boolean, find?: string }>()
defineEmits<{ star: [row: RollTableRow] }>()
/** The search is in these rows (not only in the name): the others step back */
const found = computed(() => props.rows.some(r => r.result.toLowerCase().includes((props.find ?? '').trim().toLowerCase())))
</script>

<style scoped>
.chart__head {
  padding: 0 4px 4px 62px;
  font-size: 12.5px;
  opacity: 0.6;
}
.step {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 6px 2px 6px 4px;
  border-radius: 9px;
  transition: opacity 0.2s;
}
.step + .step {
  margin-top: 2px;
}
.step__n {
  flex: none;
  min-width: 48px;
  padding: 2px 5px;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.45;
  text-align: center;
  white-space: nowrap;
  border-radius: 9px;
  color: color-mix(in srgb, var(--ab) 60%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--ab) 26%, transparent);
}
.step__text {
  flex: 1;
  min-width: 0;
  padding-top: 1px;
  font-size: 14.5px;
}
.step__star {
  flex: none;
  opacity: 0;
}
.step:hover .step__star,
.step__star:focus-visible,
.step__star--on {
  opacity: 1;
}
.step:hover {
  background: rgba(var(--v-theme-on-surface), 0.04);
}
.step--hit,
.step--hit:hover {
  background: color-mix(in srgb, var(--ab) 22%, transparent);
}
.step--off {
  opacity: 0.35;
}
</style>
