<template>
  <!-- The whole chart, made for real dice: which die to grab, type or tap what you rolled, read the row -->
  <div class="read" :class="{ 'read--fill': fill }">
    <div class="read__bar">
      <template v-if="!noDie"><v-icon size="30" class="read__die">{{ dieIcon(dice) }}</v-icon><b class="read__name">{{ dice }}</b></template>
      <input v-model="typed" class="read__n" inputmode="numeric" maxlength="4" :placeholder="$t('rollTables.yourRoll')" :aria-label="$t('rollTables.yourRoll')" @focus="($event.target as HTMLInputElement).select()" />
      <span v-if="n !== null && !hit" class="read__none" aria-live="polite">{{ $t('rollTables.noRow') }}</span>
      <v-spacer />
      <v-btn icon="mdi-dice-multiple-outline" size="small" variant="text" :aria-label="$t('rollTables.forMe')" @click="set(rollDice(dice).total)"><v-icon size="20">mdi-dice-multiple-outline</v-icon><v-tooltip activator="parent" location="top">{{ $t('rollTables.forMe') }}</v-tooltip></v-btn>
    </div>
    <div ref="list" class="read__rows">
      <RollTablesChart v-if="table.rows.length" :rows="table.rows" :columns="table.columns" :hit="hit" :find="find" :starrable="starrable" pickable @star="$emit('star', $event)" @pick="pick" />
      <div v-else class="text-body-small text-medium-emphasis">{{ $t('rollTables.noRows') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { dieIcon, rollDice, rowFor, tableDice, typedRoll, type RollTable, type RollTableRow } from '~~/types/rollTable'

const props = defineProps<{ table: RollTable, find?: string, starrable?: boolean, /** Takes the height it's given and scrolls inside */ fill?: boolean, /** The die is already shown above */ noDie?: boolean }>()
defineEmits<{ star: [row: RollTableRow] }>()
/** What was rolled */
const n = defineModel<number | null>({ default: null })
const dice = computed(() => tableDice(props.table))
const hit = computed(() => (n.value === null ? null : rowFor(props.table.rows, n.value)))
const typed = computed({ get: () => (n.value === null || tapped.value ? '' : String(n.value)), set: v => set(typedRoll(v, dice.value)) })
/** A clicked row says which one it was, not the exact number */
const tapped = ref(false)
function set(value: number | null, byRow = false) {
  tapped.value = byRow
  n.value = value
}
const pick = (row: RollTableRow) => set(hit.value === row ? null : row.min, true)

const list = ref<HTMLElement | null>(null)
/** Bring the row into view inside the chart, without moving the page */
async function show() {
  await nextTick()
  const box = list.value
  const row = box?.querySelector<HTMLElement>('.step--hit')
  if (!box || !row || !props.fill) return
  const a = box.getBoundingClientRect()
  const b = row.getBoundingClientRect()
  if (b.top < a.top || b.bottom > a.bottom) box.scrollTo({ top: box.scrollTop + b.top - a.top - Math.max(0, (a.height - b.height) / 2), behavior: 'smooth' })
}
watch(hit, show)
onMounted(show)
</script>

<style scoped>
.read--fill {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
.read__bar {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  margin-bottom: 6px;
}
.read__die {
  color: var(--ab);
}
.read__name {
  font-size: 1.0625rem;
}
.read__n {
  width: 104px;
  height: 36px;
  padding: 0 10px;
  font-size: 1rem;
  font-weight: 700;
  color: inherit;
  text-align: center;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border: 0;
  border-radius: 10px;
  outline: none;
}
.read__n::placeholder {
  font-size: 0.8125rem;
  font-weight: 500;
  color: inherit;
  opacity: 0.6;
}
.read__n:focus {
  box-shadow: inset 0 0 0 1.5px var(--ab);
}
.read__none {
  font-size: 0.8125rem;
  opacity: 0.75;
}
.read--fill .read__rows {
  flex: 1;
  min-height: 0;
  padding-bottom: 16px;
  overflow-y: auto;
  mask-image: linear-gradient(#000 calc(100% - 16px), transparent);
}
</style>
