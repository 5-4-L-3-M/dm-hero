<template>
  <div v-if="template" class="stats">
    <div v-if="abilities.length" class="stats__grid">
      <section v-for="a in abilities" :key="a.key" class="ab" :style="{ '--ab': tone(ABILITY_COLORS[a.key]) }">
        <div class="ab__head">
          <v-icon size="22">{{ ABILITY_ICONS[a.key] }}</v-icon><span>{{ a.key.toUpperCase() }}</span>
          <strong>{{ formatMod(a.mod) }}</strong><small>{{ a.score }}</small>
        </div>
        <!-- Filled = better than the bare ability, so they're trained in it -->
        <div v-if="a.save !== null" class="ab__line" :class="{ 'ab__line--good': a.save > a.mod }"><v-icon size="16">mdi-shield-half-full</v-icon><span>{{ $t('stats.save') }}</span><b>{{ formatMod(a.save) }}</b></div>
        <div v-for="s in a.skills" :key="s.name" class="ab__line" :class="{ 'ab__line--good': s.value > a.mod }"><v-icon size="16">{{ s.icon }}</v-icon><span>{{ s.label }}</span><b>{{ formatMod(s.value) }}</b></div>
      </section>
    </div>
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
import { ABILITIES, ABILITY_COLORS, DEFAULT_CHECKS, type Ability } from '~~/types/checks'
import type { StatTemplate, StatTemplateField } from '~~/types/stat-template'
import { ABILITY_ICONS, CHECK_ICONS } from '~/utils/checkIcons'

const { t } = useI18n()

/** The numbers from the stat sheet: six colored abilities with their save and skills inside */
const props = defineProps<{
  entityId: number
  /** Fields that already show somewhere else on the page (HP has one home) */
  hide?: string[]
}>()
const tone = useThemeTone()

const template = ref<StatTemplate | null>(null)
const values = ref<Record<string, unknown>>({})

async function fetchStats(id: number) {
  try {
    const data = await $fetch<{ stats: { values: Record<string, unknown> }, template: StatTemplate } | null>(`/api/entity-stats/${id}`)
    if (data) {
      template.value = data.template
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
const passives = computed(() => {
  const fields = new Set(template.value?.groups.flatMap(g => g.fields.map(f => f.name)) ?? [])
  return PASSIVES.flatMap((pv) => {
    if (!fields.has(pv.key) && !fields.has(pv.ability)) return []
    // A blank skill (or a 0 left from the template) falls back to the ability modifier
    const skill = getNumber(pv.key)
    return [{ key: pv.key, value: 10 + (skill !== 0 ? skill : getModifier(pv.ability)) }]
  })
})

function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : String(mod)
}

const PASSIVE_ICONS: Record<string, string> = { perception: 'mdi-eye', insight: 'mdi-head-heart-outline', investigation: 'mdi-magnify' }
const fields = computed(() => template.value?.groups.flatMap(g => g.fields) ?? [])
const checkKey = (name: string) => name.replaceAll('_', '-')

/** One block per ability, when the sheet has the six of them */
const abilities = computed(() => {
  const by = new Map(fields.value.map(f => [f.name, f]))
  if (!ABILITIES.every(a => by.has(a))) return []
  const skills = template.value!.groups.filter(g => g.group_type === 'skills').flatMap(g => g.fields)
  return ABILITIES.map((key: Ability) => {
    const mod = getModifier(key)
    return {
      key,
      score: getNumber(key),
      mod,
      save: by.has(`save_${key}`) ? getNumber(`save_${key}`) : null,
      skills: skills
        .filter(f => DEFAULT_CHECKS.find(c => c.key === checkKey(f.name))?.ability === key)
        .map(f => ({ name: f.name, label: resolveLabel(f.label), icon: CHECK_ICONS[checkKey(f.name)], value: getNumber(f.name) })),
    }
  })
})
/** Everything the ability blocks don't hold, group by group */
const rest = computed(() => {
  const inside = new Set(abilities.value.flatMap(a => [a.key, `save_${a.key}`, ...a.skills.map(s => s.name)]))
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
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: start;
  gap: 8px;
}
.ab {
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
.ab__line--good {
  font-weight: 700;
  background: color-mix(in srgb, var(--ab) 30%, transparent);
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
