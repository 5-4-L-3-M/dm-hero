<template>
  <div v-if="template" class="stats">
    <SharedBigNumbers :numbers="casting" />
    <div v-if="abilities.length" class="stats__grid">
      <section v-for="a in abilities" :key="a.key" class="ab" :style="{ '--ab': tone(ABILITY_COLORS[a.key]) }">
        <div class="ab__head">
          <v-icon size="22">{{ ABILITY_ICONS[a.key] }}</v-icon><span>{{ a.key.toUpperCase() }}</span>
          <strong>{{ formatMod(a.mod) }}</strong><small>{{ a.score }}</small>
        </div>
        <!-- Filled = trained in it, a star = expertise. While changing, a click goes to the next one -->
        <div v-for="l in a.lines" :key="l.name" class="ab__line" :class="{ 'ab__line--good': l.training !== 'none' }">
          <component :is="editing ? 'button' : 'span'" class="ab__name" :class="{ bare: editing }" @click="editing && train(l.name)">
            <v-icon size="16">{{ l.icon }}</v-icon><span>{{ l.label }}</span><v-icon v-if="l.training === 'expert'" size="13" :aria-label="$t('stats.expert')">mdi-star</v-icon>
          </component>
          <input v-if="editing" class="bare ab__own" inputmode="numeric" :value="formatMod(l.value)" :aria-label="l.label" @change="own(l.name, ($event.target as HTMLInputElement).value)" />
          <b v-else>{{ formatMod(l.value) }}</b>
        </div>
        <button v-if="editing" type="button" class="bare ab__cast" :class="{ 'ab__cast--on': casters.includes(a.key) }" @click="toggleCasting(a.key)"><v-icon size="16">mdi-auto-fix</v-icon>{{ $t('stats.casts') }}</button>
      </section>
    </div>
    <div v-if="abilities.length" class="stats__hint">
      <i />{{ $t('stats.trained') }}<v-icon size="14">mdi-star</v-icon>{{ $t('stats.expert') }}
      <v-btn size="x-small" variant="text" class="ml-auto text-none" :append-icon="editing ? 'mdi-check' : 'mdi-pencil'" @click="editing = !editing">{{ editing ? $t('common.done') : $t('party.change') }}</v-btn>
    </div>
    <div v-if="editing" class="text-body-small text-medium-emphasis">{{ $t('stats.trainHint') }}</div>
    <div v-if="passives.length" class="stats__pills">
      <span class="stats__label">{{ $t('stats.passives') }}</span>
      <span v-for="p in passives" :key="p.key" class="stats__pill" :style="{ '--ab': tone(ABILITY_COLORS[p.key === 'investigation' ? 'int' : 'wis']) }"><v-icon size="16">{{ PASSIVE_ICONS[p.key] }}</v-icon>{{ $t(`stats.passive.${p.key}`) }}<b>{{ p.value }}</b></span>
    </div>
    <div v-for="g in rest" :key="g.id" class="stats__pills">
      <span class="stats__label">{{ g.name }}</span>
      <span v-for="f in g.fields" :key="f.id" class="stats__pill">{{ resolveLabel(f.label) }}<v-icon v-if="f.field_type === 'boolean'" size="16">{{ values[f.name] ? 'mdi-check' : 'mdi-close' }}</v-icon><b v-else>{{ valueOf(f) }}</b></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ABILITIES, ABILITY_COLORS, type Ability } from '~~/types/checks'
import { abilityOf, castingAbilities, castingNumbers, modifierOf, passiveOf, proficiencyOf, sheetBonuses, skillKey, type Training } from '~~/types/sheet'
import type { StatTemplate, StatTemplateField } from '~~/types/stat-template'
import { ABILITY_ICONS, CHECK_ICONS } from '~/utils/checkIcons'

const { t } = useI18n()

/** The numbers from the stat sheet: six colored abilities with their save and skills inside */
const props = defineProps<{
  entityId: number
  /** Fields that already show somewhere else on the page (HP has one home) */
  hide?: string[]
  /** Level and proficiency come from here */
  metadata?: Record<string, unknown> | null
}>()
const tone = useThemeTone()

const template = ref<StatTemplate | null>(null)
let templateId = 0
const values = ref<Record<string, unknown>>({})

async function fetchStats(id: number) {
  try {
    const data = await $fetch<{ stats: { values: Record<string, unknown> }, template: StatTemplate } | null>(`/api/entity-stats/${id}`)
    if (data) {
      template.value = data.template
      templateId = data.template.id
      values.value = data.stats.values
    }
    else {
      template.value = null
      values.value = {}
    }
  }
  catch {
    template.value = null
    values.value = {}
  }
}

// Always reload on mount (template may have changed externally)
onMounted(() => fetchStats(props.entityId))
// An item went on or off, or Claude changed something
const { version: liveVersion } = useLiveRefresh()
watch(liveVersion, () => fetchStats(props.entityId))
watch(() => props.entityId, (id) => {
  if (id) fetchStats(id)
})

function resolveLabel(label: string): string {
  return label.startsWith('statPresets.') ? t(label) : label
}

function getNumber(name: string): number {
  const v = values.value[name]
  if (v && typeof v === 'object' && 'value' in v) return (v as { value: number }).value ?? 0
  return Number(v) || 0
}

function getModifier(name: string): number {
  const v = values.value[name]
  if (v && typeof v === 'object' && 'modifier' in v) return (v as { modifier: number }).modifier ?? 0
  return 0
}

function getResource(name: string): { current: number, max: number } {
  const v = values.value[name]
  if (v && typeof v === 'object' && 'current' in v) return v as { current: number, max: number }
  return { current: 0, max: 0 }
}

// Passive Perception / Insight / Investigation: 10 + the skill, or 10 + the ability modifier when the skill is blank
const PASSIVES = [
  { key: 'perception', ability: 'wis' },
  { key: 'insight', ability: 'wis' },
  { key: 'investigation', ability: 'int' },
] as const
const proficiency = computed(() => proficiencyOf(props.metadata))
const bonuses = computed(() => sheetBonuses(values.value, proficiency.value))
const passives = computed(() => {
  const fields = new Set(template.value?.groups.flatMap(g => g.fields.map(f => f.name)) ?? [])
  return PASSIVES.flatMap((pv) => {
    if (!fields.has(pv.key) && !fields.has(pv.ability)) return []
    return [{ key: pv.key, value: passiveOf(values.value, bonuses.value, pv.key) }]
  })
})

function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : String(mod)
}

const PASSIVE_ICONS: Record<string, string> = { perception: 'mdi-eye', insight: 'mdi-head-heart-outline', investigation: 'mdi-magnify' }
const fields = computed(() => template.value?.groups.flatMap(g => g.fields) ?? [])

/** One block per ability, when the sheet has the six of them */
const abilities = computed(() => {
  const by = new Map(fields.value.map(f => [f.name, f]))
  if (!ABILITIES.every(a => by.has(a))) return []
  return ABILITIES.map((key: Ability) => {
    const lines = fields.value.filter(f => abilityOf(f.name) === key).map((f) => {
      const save = f.name.startsWith('save_')
      const mod = modifierOf(values.value, key)
      return { name: f.name, label: save ? t('stats.save') : resolveLabel(f.label), icon: save ? 'mdi-shield-half-full' : CHECK_ICONS[skillKey(f.name)], ...(bonuses.value[f.name] ?? { value: mod, training: 'none' as const }) }
    })
    return { key, score: getNumber(key), mod: modifierOf(values.value, key), lines }
  })
})
/** What their spells hit with, worked out the same way */
const casting = computed(() => (abilities.value.length ? castingNumbers(props.metadata, values.value) : []).flatMap(c => [
  { key: `hit-${c.ability}`, icon: 'mdi-octagram', color: '#9575cd', label: t('stats.spellHit'), text: formatMod(c.hit), small: c.ability.toUpperCase() },
  { key: `dc-${c.ability}`, icon: 'mdi-hexagram', color: '#b07cd8', label: t('stats.spellDc'), text: String(c.dc), small: c.ability.toUpperCase() },
]))
const casters = computed(() => castingAbilities(props.metadata, values.value))

const editing = ref(false)
const NEXT: Record<Training, Training> = { none: 'trained', trained: 'expert', expert: 'none' }
async function save(change: Record<string, unknown>) {
  values.value = { ...values.value, ...change }
  await $fetch(`/api/entity-stats/${props.entityId}` as string, { method: 'POST', body: { template_id: templateId, values: values.value } })
}
/** Next step for one save or skill */
function train(name: string) {
  const ability = abilityOf(name)
  if (!ability) return
  const next = NEXT[bonuses.value[name]?.training ?? 'none']
  save({ [name]: modifierOf(values.value, ability) + (proficiency.value ?? 2) * { none: 0, trained: 1, expert: 2 }[next] })
}
/** Their own number (an item, a boon); it keeps moving with the level */
function own(name: string, raw: string) {
  const n = Number.parseInt(raw.replace(/[^\d-]/g, ''))
  if (!Number.isNaN(n) && n !== bonuses.value[name]?.value) save({ [name]: n })
}
const toggleCasting = (a: Ability) => save({ _casting: casters.value.includes(a) ? casters.value.filter(x => x !== a) : [...casters.value, a] })
/** Everything the ability blocks don't hold, group by group */
const rest = computed(() => {
  const inside = new Set(abilities.value.flatMap(a => [a.key, ...a.lines.map(l => l.name)]))
  return (template.value?.groups ?? [])
    .map(g => ({ id: g.id, name: resolveLabel(g.name), fields: g.fields.filter(f => !inside.has(f.name) && !props.hide?.includes(f.name)) }))
    .filter(g => g.fields.length)
})
function valueOf(f: StatTemplateField): string {
  if (f.field_type === 'resource') {
    const r = getResource(f.name)
    return `${r.current}/${r.max}`
  }
  if (f.field_type === 'number') return `${getNumber(f.name)}${f.has_modifier ? ` (${formatMod(getModifier(f.name))})` : ''}`
  return String(values.value[f.name] || '–')
}
</script>

<style scoped>
.stats {
  display: grid;
  gap: 10px;
}
.stats__grid {
  /* Columns, not rows: a short ability doesn't leave a hole beside a long one */
  columns: 3 158px;
  column-gap: 8px;
}
.ab {
  break-inside: avoid;
  margin-bottom: 8px;
  padding: 6px 8px 8px;
  border-top: 3px solid var(--ab);
  border-radius: 4px 4px 10px 10px;
  background: color-mix(in srgb, var(--ab) 9%, transparent);
}
.ab__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-weight: 800;
}
.ab__head .v-icon {
  color: var(--ab);
}
.ab__head strong {
  margin-left: auto;
  font-size: 21px;
  line-height: 1.2;
}
.ab__head small {
  min-width: 2ch;
  font-size: 13px;
  text-align: right;
  opacity: 0.6;
}
.ab__line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  padding: 2px 7px;
  font-size: 13px;
  line-height: 1.15;
  border-radius: 7px;
}
.ab__line .v-icon {
  opacity: 0.7;
}
.ab__line b {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.ab__name {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  text-align: left;
}
button.ab__name:hover {
  color: var(--ab);
}
.ab__own {
  width: 40px;
  padding: 1px 4px;
  text-align: center;
  font-weight: 700;
  border: 1px solid color-mix(in srgb, var(--ab) 60%, transparent);
  border-radius: 6px;
}
.ab__own:focus {
  outline: 2px solid var(--ab);
}
.ab__cast {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  margin-top: 4px;
  padding: 3px 7px;
  font-size: 12.5px;
  border: 1px dashed color-mix(in srgb, var(--ab) 55%, transparent);
  border-radius: 7px;
}
.ab__cast--on {
  font-weight: 700;
  border-style: solid;
  background: color-mix(in srgb, var(--ab) 30%, transparent);
}
.ab__line--good {
  font-weight: 700;
  background: color-mix(in srgb, var(--ab) 30%, transparent);
}
.stats__hint {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
  font-size: 12.5px;
}
.stats__hint i {
  width: 22px;
  height: 12px;
  border-radius: 4px;
  background: rgba(var(--v-theme-on-surface), 0.3);
}
.stats__pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.stats__label {
  margin-right: 4px;
  font-size: 13px;
  font-weight: 700;
  opacity: 0.7;
}
.stats__pill {
  --ab: rgb(var(--v-theme-on-surface));
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 11px;
  font-size: 13.5px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--ab) 14%, transparent);
}
</style>
