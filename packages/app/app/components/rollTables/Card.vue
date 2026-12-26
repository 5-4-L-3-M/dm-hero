<template>
  <article class="rcard" :class="{ 'rcard--open': open }" :style="{ '--ab': tone(color ?? '#9575cd') }">
    <div class="rcard__top">
      <!-- The die is the button -->
      <button type="button" class="bare die" :class="{ 'die--rolling': rolling }" :disabled="!table.rows.length" :aria-label="$t('rollTables.rollDie', { dice })" @click="roll">
        <span class="die__pic"><v-icon :size="compact ? 38 : 46" class="die__line">{{ dieIcon(dice) }}-outline</v-icon><v-icon :size="compact ? 38 : 46" class="die__fill">{{ dieIcon(dice) }}</v-icon></span>
        <span class="die__name">{{ $t('rollTables.rollDie', { dice }) }}</span>
      </button>
      <button type="button" class="bare rcard__name" :aria-expanded="open" @click="open = !open">
        <span class="rcard__title">{{ table.name }}</span>
        <span v-if="table.description && !compact" class="rcard__when" :class="{ 'rcard__when--short': !open }">{{ table.description }}</span>
      </button>
      <div class="rcard__tools">
        <v-btn :icon="table.starred ? 'mdi-star' : 'mdi-star-outline'" size="x-small" variant="text" :color="table.starred ? 'amber' : undefined" :class="{ quiet: !table.starred }" :aria-pressed="table.starred" :aria-label="starWord(table.starred)" :title="starWord(table.starred)" @click="save({ starred: !table.starred })" />
        <v-menu v-if="!compact">
          <template #activator="{ props: menuProps }">
            <v-btn v-bind="menuProps" icon="mdi-dots-vertical" size="x-small" variant="text" :aria-label="$t('common.actions')" />
          </template>
          <v-list density="compact">
            <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click="$emit('edit', table)" />
            <v-list-item prepend-icon="mdi-delete" base-color="error" :title="$t('common.delete')" @click="$emit('delete', table)" />
          </v-list>
        </v-menu>
        <v-btn :icon="open ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="x-small" variant="text" :aria-label="$t(open ? 'rollTables.close' : 'rollTables.open')" :title="$t(open ? 'rollTables.close' : 'rollTables.open')" @click="open = !open" />
      </div>
    </div>

    <!-- What came up, big; the table can stay closed -->
    <div v-if="last" class="rolled" :style="last.row ? { '--ab': stepColor(rowHeight(table.rows, last.row)) } : undefined" aria-live="polite">
      <div class="rolled__n">{{ last.total }}<small v-if="last.rolls.length > 1">{{ last.rolls.join(' + ') }}</small></div>
      <RollTablesCells v-if="last.row" :row="last.row" class="rolled__text" />
      <div v-else class="rolled__text">{{ $t('rollTables.noRow') }}</div>
      <v-btn icon="mdi-close" size="x-small" variant="text" :aria-label="$t('rollTables.clear')" :title="$t('rollTables.clear')" @click="last = null" />
    </div>

    <div v-if="open" class="rcard__rows">
      <RollTablesChart v-if="table.rows.length" :rows="table.rows" :columns="table.columns" :hit="last?.row ?? null" :find="search" starrable @star="star" />
      <div v-else class="text-body-small text-medium-emphasis">{{ $t('rollTables.noRows') }}</div>
      <div v-if="!compact && table.tags.length" class="rcard__tags">
        <span v-for="t in table.tags" :key="`${t.kind}${t.ref_id}`"><SharedEntityLink v-if="t.kind === 'entity'" pill :id="t.ref_id" :type="t.type" :name="t.name" /><template v-else><v-icon size="15" class="mr-1">mdi-calendar-star</v-icon>{{ t.name }}</template></span>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import { dieIcon, rollDice, rowFor, rowHeight, tableDice, type RollTable, type RollTableRow } from '~~/types/rollTable'
import { stepColor } from '~/utils/rollColors'

/** One roll table, closed: its die, its name, a star. Click the die to roll, the name to see the rows. */
const props = defineProps<{ table: RollTable, compact?: boolean, startOpen?: boolean, color?: string, search?: string }>()
const emit = defineEmits<{ edit: [table: RollTable], delete: [table: RollTable], changed: [table: RollTable] }>()
const tone = useThemeTone()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const dice = computed(() => tableDice(props.table))
const last = ref<{ total: number, rolls: number[], row: RollTableRow | null } | null>(null)
const open = ref(!!props.startOpen)
// Found in the rows, not in the name: show where
watch(() => props.search?.trim().toLowerCase(), (q) => {
  if (q) open.value = q.length > 2 && !props.table.name.toLowerCase().includes(q) && props.table.rows.some(r => r.result.toLowerCase().includes(q))
})

const rolling = ref(false)
function roll() {
  const r = rollDice(dice.value)
  last.value = { ...r, row: rowFor(props.table.rows, r.total) }
  rolling.value = false
  requestAnimationFrame(() => (rolling.value = true))
}

const starWord = (on: boolean | undefined) => t(on ? 'rollTables.unstar' : 'rollTables.star')
async function save(body: { starred?: boolean, star?: { row_id: number, on: boolean } }) {
  try {
    const saved = await $fetch<RollTable>(`/api/roll-tables/${props.table.id}`, { method: 'PATCH', body })
    if (last.value?.row) last.value.row = rowFor(saved.rows, last.value.total)
    // eslint-disable-next-line vue/no-mutating-props -- lists that don't listen still show the star
    Object.assign(props.table, saved)
    emit('changed', saved)
  }
  catch {
    snackbar.error(t('party.saveFailed'))
  }
}
const star = (row: RollTableRow) => save({ star: { row_id: row.id!, on: !row.starred } })
</script>

<style scoped>
.rcard {
  border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
  border-radius: 14px;
  background: color-mix(in srgb, var(--ab) 6%, rgb(var(--v-theme-surface)));
}
.rcard__top {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 8px 8px 10px;
}
.die {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  min-width: 62px;
  padding: 4px;
  cursor: pointer;
  border-radius: 10px;
}
.die__pic {
  position: relative;
  display: grid;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
.die__fill {
  position: absolute;
  inset: 0;
  color: var(--ab);
  opacity: 0;
  transition: opacity 0.15s;
}
.die:hover .die__fill,
.die:focus-visible .die__fill {
  opacity: 1;
}
.die__name {
  padding: 0 7px;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.5;
  white-space: nowrap;
  border-radius: 8px;
  transition: background 0.15s;
}
.die:hover .die__name,
.die:focus-visible .die__name {
  background: color-mix(in srgb, var(--ab) 35%, transparent);
}
.die--rolling .die__pic {
  animation: rolls 0.45s ease-out;
}
@keyframes rolls {
  from { transform: rotate(-200deg) scale(0.8); }
}
@media (prefers-reduced-motion: reduce) {
  .die--rolling .die__pic {
    animation: none;
  }
}
.rcard__name {
  flex: 1;
  min-width: 0;
  text-align: left;
  cursor: pointer;
}
.rcard__title {
  display: block;
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.rcard__when {
  display: block;
  margin-top: 2px;
  font-size: 13px;
  line-height: 1.35;
  white-space: pre-line;
  opacity: 0.7;
}
.rcard__when--short {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.rcard__tools {
  display: flex;
  flex: none;
}
.quiet {
  opacity: 0.45;
}
.quiet:hover,
.quiet:focus-visible {
  opacity: 1;
}
.rolled {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  margin: 0 10px 10px;
  padding: 10px 6px 10px 14px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--ab) 18%, transparent);
}
.rolled__n {
  min-width: 34px;
  font-size: 32px;
  font-weight: 800;
  line-height: 1;
  text-align: center;
  color: var(--ab);
}
.rolled__n small {
  display: block;
  margin-top: 3px;
  font-size: 11px;
  font-weight: 400;
}
.rolled__text {
  flex: 1;
  min-width: 0;
  font-size: 15.5px;
}
.rcard__rows {
  padding: 0 10px 10px;
}
.rcard__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 8px;
  font-size: 13px;
}
</style>
