<template>
  <v-sheet v-if="pc" border rounded="lg" class="champ" :style="{ '--res': tone('#9575cd') }">
    <!-- HP -->
    <section class="champ__part champ__part--hp">
      <div class="champ__head">
        <span>{{ $t('players.inspiration') }}</span>
        <PlayersInspiration :id="id" />
      </div>
      <PlayersHpEditor :id="id" />
    </section>

    <section class="champ__part champ__part--comp">
      <div class="champ__head">
        <span>{{ $t('forms.title') }}</span>
      </div>
      <PlayersForms :id="id" />
      <PlayersFormStats :id="id" class="mt-3" />
    </section>

    <section class="champ__part champ__part--comp">
      <div class="champ__head">
        <span>{{ $t('companions.title') }}</span>
      </div>
      <PlayersCompanions :id="id" />
    </section>

    <!-- Conditions -->
    <section class="champ__part champ__part--cond">
      <div class="champ__head">
        <span>{{ $t('party.conditions') }}</span>
      </div>
      <PlayersConditionPicker :id="id" />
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
        <span class="champ__res-name"><SharedRuleName :rule="ruleOf(row)">{{ row.label }}</SharedRuleName></span>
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
            :style="{ '--dot': tone(row.kind === 'slots' ? '#9575cd' : '#26a69a') }"
            :class="{ 'champ__dot--used': n > row.max - row.used }"
            :aria-label="n > row.max - row.used ? $t('party.getBack', { name: row.label }) : $t('party.spend', { name: row.label })"
            @click="spend(row, n > row.max - row.used ? -1 : 1)"
          >
            <!-- A slot is a cut gem, a use is a rune stone. Spent ones go dark -->
            <svg v-if="row.kind === 'slots'" viewBox="0 0 24 26" width="22" height="24" aria-hidden="true"><path d="M12 1 L22 8 V18 L12 25 L2 18 V8 Z" class="gem" /><path d="M12 1 L16.5 9.5 V16.5 L12 25 L7.5 16.5 V9.5 Z M2 8 L7.5 9.5 H16.5 L22 8 M2 18 L7.5 16.5 H16.5 L22 18" class="gem__cut" /></svg>
            <svg v-else viewBox="0 0 24 26" width="22" height="24" aria-hidden="true"><path d="M7 3 C12 0 18 2 21 8 C23 14 21 21 16 24 C10 26 4 23 2 17 C1 11 3 5 7 3 Z" class="gem" /><path d="M12 7 V19 M12 7 L16 11 L12 14 M12 19 L8 16" class="gem__cut" /></svg>
          </button>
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
      <PlayersRestShelf v-else :id="id" class="mt-2" />
    </section>
  </v-sheet>
</template>

<script setup lang="ts">
import { slotLevel, type RuleRef } from '~~/types/abilities'
import type { CombatResources } from '~~/types/encounter'

/** Everything about a champion that changes during play, in one place. */
const props = defineProps<{ id: number }>()
const party = usePartyStore()
const campaign = useCampaignStore()
const tone = useThemeTone()
const { t } = useI18n()
const pc = computed(() => party.byId(props.id))
onMounted(() => {
  if (!pc.value) party.load(campaign.activeCampaignIdNumber)
})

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
/** A slot level points at the spells that go in it, a use at the ability itself */
function ruleOf(row: Row): RuleRef {
  const level = row.kind === 'slots' ? Number(row.name) : slotLevel(row.name)
  return level ? { name: row.label, owner: props.id, level } : { name: row.name, owner: props.id }
}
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
}
.champ__part + .champ__part {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.1);
}
.champ__part--hp {
  --part: rgb(var(--v-theme-success));
}
.champ__part--comp {
  --part: rgb(var(--v-theme-info));
}
.champ__part--cond {
  --part: rgb(var(--v-theme-warning));
}
.champ__part--res {
  --part: var(--res);
}
.champ__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: color-mix(in srgb, var(--part) 70%, rgb(var(--v-theme-on-surface)));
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
  display: grid;
  place-items: center;
  width: 26px;
  height: 28px;
  border-radius: 6px;
  cursor: pointer;
  transition: transform 0.15s;
}
.champ__dot:hover {
  transform: translateY(-2px);
}
.gem {
  fill: var(--dot);
  stroke: color-mix(in oklch, var(--dot) 70%, #000);
  stroke-width: 1.4;
  stroke-linejoin: round;
  transition: fill 0.25s;
}
.gem__cut {
  fill: none;
  stroke: rgba(255, 255, 255, 0.55);
  stroke-width: 1.1;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.champ__dot--used .gem {
  fill: transparent;
  stroke: rgba(var(--v-theme-on-surface), 0.45);
}
.champ__dot--used .gem__cut {
  stroke: rgba(var(--v-theme-on-surface), 0.22);
}
.champ__dot--used:hover .gem {
  fill: color-mix(in srgb, var(--dot) 35%, transparent);
}
.champ__dot:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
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
