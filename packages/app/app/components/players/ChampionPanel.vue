<template>
  <v-sheet v-if="pc" border rounded="lg" class="champ">
    <!-- HP -->
    <section class="champ__part champ__part--hp">
      <div class="d-flex align-baseline mb-1">
        <span class="champ__hp">{{ pc.max_hp ? pc.current_hp ?? pc.max_hp : '–' }}</span>
        <span v-if="pc.max_hp" class="text-medium-emphasis ml-1">/ {{ pc.max_hp }}</span>
        <v-chip v-if="pc.temp_hp" size="small" color="info" variant="tonal" class="ml-2">+{{ pc.temp_hp }} {{ $t('party.tempShort') }}</v-chip>
        <v-spacer />
        <v-chip v-if="pc.fight" size="small" color="error" variant="tonal" prepend-icon="mdi-sword-cross">{{ $t('party.inFight') }}</v-chip>
      </div>
      <v-progress-linear :model-value="pc.max_hp ? ((pc.current_hp ?? pc.max_hp) / pc.max_hp) * 100 : 0" :color="hpColor(pc)" height="8" rounded class="mb-3" />
      <PlayersHpEditor :id="id" />
    </section>

    <!-- Conditions: only the ones they have, all of them behind the button -->
    <section class="champ__part champ__part--cond">
      <div class="champ__head">
        <span>{{ $t('party.conditions') }}</span>
        <v-btn size="x-small" variant="text" :append-icon="pickConditions ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="pickConditions = !pickConditions">
          {{ pickConditions ? $t('common.close') : $t('party.change') }}
        </v-btn>
      </div>
      <PlayersConditionPicker v-if="pickConditions" :id="id" />
      <div v-else-if="conditions.length" class="d-flex flex-wrap ga-1">
        <v-chip v-for="c in conditions" :key="c.key" size="small" variant="flat" :color="c.color" :prepend-icon="c.icon" closable @click:close="party.toggleCondition(id, c.key)">
          {{ c.name }}
          <v-tooltip activator="parent" location="top" max-width="280">{{ c.rule }}</v-tooltip>
        </v-chip>
      </div>
      <div v-else class="text-body-small text-medium-emphasis">{{ $t('party.noConditions') }}</div>
    </section>

    <!-- Spell slots and limited uses: click a dot to spend it or get it back -->
    <section class="champ__part champ__part--res">
      <div class="champ__head">
        <span>{{ $t('party.resources') }}</span>
        <v-btn size="x-small" variant="text" :append-icon="editing ? 'mdi-check' : 'mdi-pencil'" @click="editing = !editing">
          {{ editing ? $t('party.doneEditing') : $t('party.change') }}
        </v-btn>
      </div>
      <div v-for="row in rows" :key="row.key" class="champ__res">
        <span class="champ__res-name">{{ row.label }}</span>
        <template v-if="editing">
          <v-btn icon="mdi-minus" size="x-small" variant="text" :aria-label="$t('party.fewer', { name: row.label })" @click="setMax(row, row.max - 1)" />
          <span class="champ__max">{{ row.max }}</span>
          <v-btn icon="mdi-plus" size="x-small" variant="text" :aria-label="$t('party.more', { name: row.label })" @click="setMax(row, row.max + 1)" />
          <v-btn icon="mdi-delete-outline" size="x-small" variant="text" color="error" :aria-label="$t('party.removeResource', { name: row.label })" @click="setMax(row, 0)" />
        </template>
        <template v-else-if="row.max <= 10">
          <button
            v-for="n in row.max"
            :key="n"
            type="button"
            class="bare champ__dot"
            :class="[`champ__dot--${row.kind}`, { 'champ__dot--used': n > row.max - row.used }]"
            :aria-label="n > row.max - row.used ? $t('party.getBack', { name: row.label }) : $t('party.spend', { name: row.label })"
            @click="spend(row, n > row.max - row.used ? -1 : 1)"
          />
          <span class="champ__left">{{ row.max - row.used }}/{{ row.max }}</span>
        </template>
        <template v-else>
          <v-btn icon="mdi-minus" size="x-small" variant="tonal" :aria-label="$t('party.spend', { name: row.label })" @click="spend(row, 1)" />
          <span class="champ__max">{{ row.max - row.used }}/{{ row.max }}</span>
          <v-btn icon="mdi-plus" size="x-small" variant="tonal" :aria-label="$t('party.getBack', { name: row.label })" @click="spend(row, -1)" />
        </template>
      </div>
      <div v-if="!rows.length && !editing" class="text-body-small text-medium-emphasis">{{ $t('party.noResources') }}</div>

      <div v-if="editing" class="d-flex align-center ga-2 mt-2">
        <v-text-field v-model="newName" :placeholder="$t('party.newResource')" density="compact" variant="outlined" hide-details maxlength="60" @keydown.enter.prevent="addUse" />
        <v-btn size="small" variant="tonal" color="primary" :disabled="!newName.trim()" @click="addUse">{{ $t('party.add') }}</v-btn>
      </div>
      <div v-if="editing" class="d-flex flex-wrap ga-1 mt-2">
        <v-btn size="small" variant="text" prepend-icon="mdi-plus" :disabled="slotCount >= 9" @click="addSlot">{{ $t('party.addSlotLevel', { level: slotCount + 1 }) }}</v-btn>
        <v-btn size="small" variant="text" prepend-icon="mdi-restore" @click="party.change(id, { resources: null })">{{ $t('party.classDefaults') }}</v-btn>
      </div>
      <v-btn v-else size="small" variant="tonal" prepend-icon="mdi-campfire" class="mt-2" @click="party.longRest(id)">
        {{ $t('party.longRest') }}
        <v-tooltip activator="parent" location="top" max-width="260">{{ $t('party.longRestHint') }}</v-tooltip>
      </v-btn>
    </section>
  </v-sheet>
</template>

<script setup lang="ts">
import type { CombatResources } from '~~/types/encounter'
import { CONDITIONS } from '~~/types/combat-conditions'
import { hpColor } from '~/utils/party'

/** Everything about a champion that changes during play, in one place. */
const props = defineProps<{ id: number }>()
const party = usePartyStore()
const campaign = useCampaignStore()
const { t } = useI18n()
const pc = computed(() => party.byId(props.id))
onMounted(() => {
  if (!pc.value) party.load(campaign.activeCampaignIdNumber)
})

const pickConditions = ref(false)
const conditions = computed(() => CONDITIONS.filter(c => pc.value?.conditions.includes(c.key)))

const editing = ref(false)
const newName = ref('')
interface Row { key: string, name: string, kind: 'slots' | 'uses', label: string, max: number, used: number }
const rows = computed<Row[]>(() => {
  const r = pc.value?.resources
  if (!r) return []
  return [
    ...Object.entries(r.slots).sort(([a], [b]) => Number(a) - Number(b)).map(([k, v]) => ({ key: `s${k}`, name: k, kind: 'slots' as const, label: t('party.slotLevel', { level: k }), ...v })),
    ...Object.entries(r.uses).map(([k, v]) => ({ key: `u${k}`, name: k, kind: 'uses' as const, label: k, ...v })),
  ]
})
const slotCount = computed(() => Object.keys(pc.value?.resources.slots ?? {}).length)

function save(change: (r: CombatResources) => void) {
  if (!pc.value) return
  const next = JSON.parse(JSON.stringify(pc.value.resources)) as CombatResources
  change(next)
  party.change(props.id, { resources: next })
}
function spend(row: Row, by: 1 | -1) {
  save((r) => {
    const x = r[row.kind][row.name]
    if (x) x.used = Math.min(x.max, Math.max(0, x.used + by))
  })
}
function setMax(row: Row, max: number) {
  save((r) => {
    if (max < 1) Reflect.deleteProperty(r[row.kind], row.name)
    else r[row.kind][row.name] = { max: Math.min(99, max), used: Math.min(max, row.used) }
  })
}
function addUse() {
  const name = newName.value.trim()
  if (!name) return
  save((r) => {
    r.uses[name] ??= { max: 1, used: 0 }
  })
  newName.value = ''
}
function addSlot() {
  save((r) => {
    for (let l = 1; l <= 9; l++) {
      if (r.slots[String(l)]) continue
      r.slots[String(l)] = { max: 1, used: 0 }
      break
    }
  })
}
</script>

<style scoped>
.champ {
  overflow: hidden;
}
.champ__part {
  padding: 12px 14px;
  border-left: 4px solid var(--part);
}
.champ__part + .champ__part {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.1);
}
.champ__part--hp {
  --part: rgb(var(--v-theme-success));
}
.champ__part--cond {
  --part: rgb(var(--v-theme-warning));
}
.champ__part--res {
  --part: #9575cd;
}
.champ__hp {
  font-size: 32px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.champ__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 700;
  margin-bottom: 6px;
}
.champ__res {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  min-height: 30px;
}
.champ__res-name {
  min-width: 130px;
  font-size: 14px;
}
.champ__dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid var(--dot);
  background: var(--dot);
  cursor: pointer;
}
.champ__dot--slots {
  --dot: #9575cd;
}
.champ__dot--uses {
  --dot: #26a69a;
  border-radius: 6px;
}
.champ__dot--used {
  background: transparent;
  opacity: 0.55;
}
.champ__dot:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.champ__left,
.champ__max {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  min-width: 34px;
  text-align: center;
  opacity: 0.75;
}
</style>
