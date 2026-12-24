<template>
  <div>
    <div class="rcard__name"><v-icon size="16" :style="{ color: 'var(--kind)' }">{{ ruleLook(rule).icon }}</v-icon>{{ detail?.name ?? rule.name }}</div>
    <template v-if="rule.level !== undefined">
      <div v-if="spells.length">{{ spells.map(s => s.name).join(', ') }}</div>
      <div v-else class="rcard__quiet">{{ $t('ruleInfo.noSpells') }}</div>
    </template>
    <template v-else>
      <div v-if="facts.length" class="rcard__facts"><span v-for="f in facts" :key="f.key"><v-icon size="13">{{ f.icon }}</v-icon>{{ f.text }}</span></div>
      <SharedRuleEffects v-if="condition && !detail?.note" :text="condition.rule" class="mt-1" />
      <div v-else-if="short" class="rcard__text"><SharedFormattedInline :parts="short" /></div>
      <div v-else-if="loaded" class="rcard__quiet">{{ $t('ruleInfo.nothing') }}</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { RuleRef } from '~~/types/abilities'
import { parseInline } from '~/utils/formattedText'
import { decorate } from '~/utils/gameTerms'
import { ruleLook } from '~/utils/rules'

/** The short version, for the hover card: what they wrote on the sheet, or the first lines of the rules */
const props = defineProps<{ rule: RuleRef }>()
const { loaded, detail, condition, spells, official, facts } = useRule(() => props.rule)
const short = computed(() => {
  const d = detail.value
  const own = d?.sheets.find(s => s.id === props.rule.owner && s.text) ?? d?.sheets.find(s => s.text)
  const theirs = official.value[0]
  // A spell's line on the sheet is a reminder ("Ritual", "60 ft"): the rules say what it does
  const text = d?.note || condition.value?.rule || (theirs?.kind === 'spell' ? theirs.text : own?.text || theirs?.text) || own?.text
  if (!text) return null
  const flat = text.replace(/\n\s*-?\s*/g, ' ').replace(/\s+/g, ' ')
  const cut = flat.length > 240 ? `${flat.slice(0, 240).replace(/\s\S*$/, '')}…` : flat
  return decorate(parseInline(cut.replace(/\*\*(?!.*\*\*)/, '')), { match: null, find: new Map() }, new Set(), undefined, true)
})
</script>

<style scoped>
.rcard__name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 700;
}
.rcard__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  margin: 2px 0 4px;
  opacity: 0.75;
}
.rcard__facts span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rcard__text {
  margin-top: 4px;
  line-height: 1.45;
}
.rcard__quiet {
  opacity: 0.7;
}
</style>
