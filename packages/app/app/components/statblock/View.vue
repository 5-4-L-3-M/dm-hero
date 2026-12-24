<template>
  <div class="statblock" :class="{ 'statblock--compact': compact }">
    <div v-if="name || subtitle" class="mb-2">
      <div v-if="name" class="sb-name">{{ name }}</div>
      <div v-if="subtitle" class="sb-sub">{{ subtitle }}</div>
    </div>

    <!-- Defense -->
    <SharedBigNumbers :numbers="numbers" class="mb-3" @roll="n => n.roll && roll(n.label ?? '', n.roll)" />

    <!-- Abilities: click one to roll a check -->
    <div v-if="hasAbilities" class="sb-abilities">
      <button v-for="a in ABILITIES" :key="a" type="button" class="bare sb-ability" :style="{ '--ab': tone(ABILITY_COLORS[a]) }" :title="$t('statblock.rollCheck')" @click="roll(a.toUpperCase(), `1d20${fmtMod(abilityMod(block[a]))}`)">
        <span class="sb-ab-name"><v-icon size="16">{{ ABILITY_ICONS[a] }}</v-icon>{{ a.toUpperCase() }}</span>
        <strong>{{ fmtMod(abilityMod(block[a])) }}</strong>
        <small>{{ block[a] ?? 10 }}</small>
      </button>
    </div>

    <!-- Details -->
    <div class="sb-details">
      <div v-for="d in details" :key="d.key"><b>{{ $t(`statblock.fields.${d.key}`) }}</b> {{ d.value }}</div>
    </div>

    <!-- Last rolls -->
    <div v-if="rolls.length" class="sb-rolls">
      <div v-for="(r, i) in rolls" :key="r.id" class="sb-rollres" :class="{ 'sb-rollres--old': i > 0 }">
        <span class="sb-rollres-label">{{ r.label }}</span>
        <b class="sb-rollres-total" :class="{ crit: r.crit, fumble: r.fumble }">{{ r.total }}</b>
        <span class="sb-rollres-detail">{{ r.detail }}</span>
      </div>
    </div>

    <!-- Traits / actions … -->
    <template v-for="s in sections" :key="s.key">
      <div class="sb-section">{{ $t(`statblock.sections.${s.key}`) }}</div>
      <div v-for="(f, i) in s.items" :key="i" class="sb-feature">
        <span class="sb-fname">{{ f.name }}.</span>
        <span class="sb-ftext"><SharedFormattedInline :parts="marked(f.text)" /></span>
        <div v-if="rollable && rollPartsOf(f.text).length" class="sb-chips">
          <v-chip
            v-for="(p, j) in rollPartsOf(f.text)"
            :key="j"
            size="small"
            :variant="p.dice ? 'flat' : 'outlined'"
            :color="p.kind === 'hit' ? 'primary' : p.kind === 'damage' ? 'error' : undefined"
            :prepend-icon="p.kind === 'hit' ? 'mdi-target' : p.kind === 'damage' ? 'mdi-sword' : 'mdi-shield-alert-outline'"
            :disabled="!p.dice"
            @click="p.dice && roll(`${f.name} · ${p.kind === 'hit' ? $t('statblock.toHit') : p.label}`, p.dice, p.kind === 'hit')"
          >
            {{ p.label }}
          </v-chip>
        </div>
      </div>
    </template>

    <div v-if="block.notes" class="sb-section">{{ $t('statblock.sections.notes') }}</div>
    <div v-if="block.notes" class="sb-notes">{{ block.notes }}</div>
  </div>
</template>

<script setup lang="ts">
import { ABILITIES, FEATURE_SECTIONS, abilityMod, fmtMod, rollParts, type StatBlock, type StatFeature } from '~~/types/statblock'
import { ABILITY_COLORS } from '~~/types/checks'
import { ABILITY_ICONS } from '~/utils/checkIcons'
import { rollDice } from '~~/types/rollTable'
import { parseInline } from '~/utils/formattedText'
import { decorate } from '~/utils/gameTerms'

/** A 5e stat block that reads at a glance; attacks, checks and HP roll on click. */
const props = withDefaults(defineProps<{ block: StatBlock, name?: string | null, rollable?: boolean, compact?: boolean }>(), { name: null, rollable: true, compact: false })

const { t } = useI18n()
const tone = useThemeTone()
const subtitle = computed(() => [props.block.size, props.block.kind].filter(Boolean).join(' ') + (props.block.alignment ? `, ${props.block.alignment}` : ''))
const hasAbilities = computed(() => ABILITIES.some(a => props.block[a] != null))
/** Proficiency isn't written on a stat block; it follows from the challenge rating */
const proficiency = computed(() => {
  const cr = props.block.cr ? (props.block.cr.includes('/') ? 0 : Number.parseInt(props.block.cr)) : Number.NaN
  return Number.isNaN(cr) ? null : 2 + Math.floor(Math.max(0, cr - 1) / 4)
})
const numbers = computed(() => {
  const b = props.block
  return [
    { key: 'ac', icon: 'mdi-shield', color: '#4f8fe0', label: 'AC', text: String(b.ac ?? ''), small: b.ac_note ?? undefined },
    { key: 'hp', icon: 'mdi-heart', color: '#d9534f', label: 'HP', text: String(b.hp ?? ''), small: b.hp_formula ?? undefined, roll: b.hp_formula ?? undefined },
    { key: 'speed', icon: 'mdi-hexagon', color: '#3fa777', label: t('players.character.speedShort'), text: b.speed?.match(/\d+/)?.[0] ?? '', small: b.speed ?? undefined },
    { key: 'prof', icon: 'mdi-circle', color: '#b07cd8', label: t('players.character.proficiencyShort'), text: proficiency.value === null ? '' : fmtMod(proficiency.value) },
    { key: 'cr', icon: 'mdi-pentagon', color: '#a08b76', label: 'CR', text: b.cr ?? '', small: b.xp ? `${b.xp} XP` : undefined },
    { key: 'dc', icon: 'mdi-octagram', color: '#9575cd', label: t('statblock.fields.spell_dc'), text: String(b.spell_dc ?? '') },
  ].filter(n => n.text)
})
const DETAIL_KEYS = ['saves', 'skills', 'vulnerabilities', 'resistances', 'immunities', 'condition_immunities', 'senses', 'languages'] as const
const details = computed(() => DETAIL_KEYS.flatMap(k => (props.block[k] ? [{ key: k, value: props.block[k] as string }] : [])))
const sections = computed(() => FEATURE_SECTIONS.flatMap(k => ((props.block[k] as StatFeature[] | undefined)?.length ? [{ key: k, items: props.block[k] as StatFeature[] }] : [])))

const names = useNameIndex()
const rules = useRuleNames()
/** Dice, saves, conditions, spells and names stand out, as in every other text */
const marked = (text: string) => decorate(parseInline(text), names.value, new Set(), { names: rules.value, seen: new Set() })

const cache = new Map<string, ReturnType<typeof rollParts>>()
function rollPartsOf(text: string) {
  if (!cache.has(text)) cache.set(text, rollParts(text))
  return cache.get(text)!
}

const rolls = ref<Array<{ id: number, label: string, total: number, detail: string, crit: boolean, fumble: boolean }>>([])
let seq = 0
function roll(label: string, dice: string, d20 = false) {
  const r = rollDice(dice)
  const first = r.rolls[0] ?? 0
  const bonus = r.total - r.rolls.reduce((a, b) => a + b, 0)
  rolls.value = [{
    id: ++seq,
    label,
    total: r.total,
    detail: `${dice} → ${r.rolls.join(' + ')}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}`,
    crit: (d20 || dice.startsWith('1d20')) && first === 20,
    fumble: (d20 || dice.startsWith('1d20')) && first === 1,
  }, ...rolls.value].slice(0, 3)
}
</script>

<style scoped>
.statblock {
  --sb-accent: rgb(var(--v-theme-primary));
  line-height: 1.45;
}
.sb-name {
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--sb-accent);
}
.sb-sub {
  font-style: italic;
  opacity: 0.75;
  font-size: 0.9rem;
}
.sb-abilities {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(58px, 1fr));
  gap: 6px;
  margin-bottom: 10px;
}
.sb-ability {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 5px 2px 6px;
  border-top: 3px solid var(--ab);
  border-radius: 4px 4px 10px 10px;
  background: color-mix(in srgb, var(--ab) 11%, transparent);
}
.sb-ability:hover {
  background: color-mix(in srgb, var(--ab) 28%, transparent);
}
.sb-ab-name {
  display: flex;
  gap: 3px;
  align-items: center;
  font-size: 0.78rem;
  font-weight: 700;
}
.sb-ab-name .v-icon {
  color: var(--ab);
}
.sb-ability strong {
  font-size: 1.35rem;
  line-height: 1.2;
}
.sb-ability small {
  opacity: 0.6;
}
.sb-details {
  font-size: 0.9rem;
  margin-bottom: 4px;
}
.sb-details b {
  color: var(--sb-accent);
  font-weight: 600;
}
.sb-section {
  margin: 12px 0 6px;
  padding-bottom: 2px;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--sb-accent);
  border-bottom: 1px solid rgba(var(--v-theme-primary), 0.4);
}
.sb-feature {
  margin-bottom: 8px;
  font-size: 0.95rem;
}
.sb-fname {
  font-weight: 700;
  font-style: italic;
  margin-right: 4px;
}
.sb-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.sb-notes {
  white-space: pre-line;
  font-size: 0.92rem;
}
.sb-rolls {
  margin: 8px 0;
}
.sb-rollres {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(var(--v-theme-primary), 0.14);
  margin-bottom: 4px;
}
.sb-rollres--old {
  opacity: 0.55;
  background: transparent;
  padding: 2px 10px;
}
.sb-rollres-label {
  font-size: 0.85rem;
}
.sb-rollres-total {
  font-size: 1.35rem;
}
.sb-rollres--old .sb-rollres-total {
  font-size: 1rem;
}
.sb-rollres-total.crit {
  color: rgb(var(--v-theme-success));
}
.sb-rollres-total.fumble {
  color: rgb(var(--v-theme-error));
}
.sb-rollres-detail {
  font-size: 0.75rem;
  opacity: 0.7;
}
.statblock--compact .sb-abilities {
  gap: 4px;
}
.statblock--compact .sb-name {
  font-size: 1.15rem;
}
</style>
