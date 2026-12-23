<template>
  <div>
    <div class="ready__sum">
      <span v-for="c in columns" :key="c.key" class="ready__stat" :class="{ 'ready__stat--done': c.done === c.total }">
        <strong>{{ c.done }}/{{ c.total }}</strong> {{ c.label }}
      </span>
    </div>
    <div class="ready__scroll">
      <table class="ready">
        <thead>
          <tr>
            <th />
            <th v-for="c in columns" :key="c.key">
              {{ c.label }}
              <button v-if="c.own" type="button" class="bare ready__x" :aria-label="$t('tonight.ready.removeColumn', { name: c.label })" @click="setChecks(checks.filter(x => x !== c.label))">×</button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id">
            <th>
              <v-icon size="14" class="mr-1">{{ r.type === 'npc' ? 'mdi-account' : 'mdi-map-marker' }}</v-icon>
              <SharedEntityLink :id="r.id" :type="r.type" :name="r.name" />
            </th>
            <td v-for="c in columns" :key="c.key">
              <button v-if="c.own" type="button" class="bare ready__tick" :aria-label="`${r.name}: ${c.label}`" :aria-pressed="c.has(r)" @click="toggle(c.label, r.id)">
                <v-icon size="18" :color="c.has(r) ? 'success' : undefined">{{ c.has(r) ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>
              </button>
              <v-icon v-else-if="c.applies(r)" size="18" :color="c.has(r) ? 'success' : 'warning'">{{ c.has(r) ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="!rows.length" class="text-body-small text-medium-emphasis">{{ $t('tonight.people.empty') }}</div>
    <input v-model="name" class="bare ready__add" :placeholder="$t('tonight.ready.addColumn')" maxlength="20" @keydown.enter="add" />
  </div>
</template>

<script setup lang="ts">
import type { TonightBlock } from '~~/types/tonight'

/** What tonight's people and places still miss. The DM's own columns are ticked by hand. */
interface Row { id: number, name: string, image: string | null, type: 'npc' | 'location' }
const props = defineProps<{ block: TonightBlock }>()
const store = useTonightStore()
const cards = useCardsStore()
const { people, places } = useTonightCast()
const { t } = useI18n()

const rows = computed<Row[]>(() => [...people.value.map(p => ({ ...p, type: 'npc' as const })), ...places.value.map(p => ({ ...p, type: 'location' as const }))])
const checks = computed(() => props.block.config.checks ?? [])
const ticks = computed(() => props.block.config.ticks ?? {})
const columns = computed(() => {
  const npc = (r: Row) => r.type === 'npc'
  const list = [
    // The first two slots: how they look and how they talk, unless they've been renamed
    ...cards.slots.slice(0, 2).map(s => ({ key: `slot-${s.key}`, label: s.label, own: false, applies: npc, has: (r: Row) => !!cards.cards[r.id]?.[s.key] })),
    { key: 'picture', label: t('tonight.ready.picture'), own: false, applies: () => true, has: (r: Row) => !!r.image },
    { key: 'pin', label: t('tonight.ready.pin'), own: false, applies: (r: Row) => !npc(r), has: (r: Row) => store.pinned.includes(r.id) },
    { key: 'prices', label: t('tonight.ready.prices'), own: false, applies: (r: Row) => store.stocked.includes(r.id), has: (r: Row) => store.stocked.includes(r.id) },
    ...checks.value.map(c => ({ key: `own-${c}`, label: c, own: true, applies: () => true, has: (r: Row) => !!ticks.value[c]?.includes(r.id) })),
  ]
  return list.map((c) => {
    const those = rows.value.filter(r => c.applies(r))
    return { ...c, total: those.length, done: those.filter(r => c.has(r)).length }
  }).filter(c => c.total || c.own)
})

const name = ref('')
const setChecks = (list: string[]) => store.change(props.block.id, { config: { ...props.block.config, checks: list } })
function add() {
  const n = name.value.trim()
  name.value = ''
  if (n && !checks.value.includes(n)) setChecks([...checks.value, n])
}
function toggle(column: string, id: number) {
  const now = ticks.value[column] ?? []
  store.change(props.block.id, { config: { ...props.block.config, ticks: { ...ticks.value, [column]: now.includes(id) ? now.filter(x => x !== id) : [...now, id] } } })
}
</script>

<style scoped>
.ready__sum {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}
.ready__stat {
  padding: 2px 9px;
  border-radius: 10px;
  font-size: 12px;
  background: rgba(var(--v-theme-warning), 0.16);
}
.ready__stat--done {
  background: rgba(var(--v-theme-success), 0.18);
}
.ready__scroll {
  max-height: 420px;
  overflow: auto;
}
.ready {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.ready thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 4px;
  font-size: 12px;
  background: rgb(var(--v-theme-surface));
}
.ready tbody th {
  padding: 4px 6px 4px 0;
  text-align: left;
  font-weight: 500;
}
.ready td {
  text-align: center;
}
.ready tbody tr + tr > * {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
.ready__tick,
.ready__x {
  cursor: pointer;
}
.ready__x {
  opacity: 0.5;
}
.ready__add {
  width: 100%;
  margin-top: 6px;
  padding: 4px 8px;
  font-size: 13px;
}
</style>
