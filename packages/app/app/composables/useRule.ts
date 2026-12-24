import type { RuleRef } from '~~/types/abilities'
import { conditionOf } from '~/utils/rules'

/** Everything the hover card and the side tab show about one spell, ability or condition */
export function useRule(ref: () => RuleRef) {
  const rules = useRulesStore()
  const { t } = useI18n()
  const loaded = computed(() => ref().level !== undefined || !!rules.detailOf(ref()))
  watch([ref, () => rules.index], () => rules.loadDetail(ref()), { immediate: true })

  const detail = computed(() => rules.detailOf(ref()))
  const condition = computed(() => conditionOf(ref()))
  /** "Level 2": the spells they have there */
  const spells = computed(() => ref().level === undefined ? [] : rules.abilitiesOf(ref().owner).filter(a => a.kind === 'spell' && a.level === ref().level))
  const official = computed(() => detail.value?.official ?? [])
  const facts = computed(() => {
    const r = official.value[0]
    const mine = detail.value?.sheets.find(s => s.id === ref().owner) ?? detail.value?.sheets[0]
    if (r?.kind === 'spell') {
      return [
        { key: 'level', icon: 'mdi-auto-fix', text: r.level ? t('ruleInfo.level', { n: r.level }) : t('ruleInfo.cantrip'), strong: true },
        { key: 'cast', icon: 'mdi-timer-sand', text: r.cast },
        { key: 'range', icon: 'mdi-arrow-expand-horizontal', text: r.range },
        { key: 'duration', icon: 'mdi-clock-outline', text: r.duration },
        { key: 'conc', icon: 'mdi-brain', text: r.conc ? t('ruleInfo.concentration') : '' },
        { key: 'ritual', icon: 'mdi-book-open-variant', text: r.ritual ? t('ruleInfo.ritual') : '' },
      ].filter(f => f.text)
    }
    return [
      { key: 'group', icon: 'mdi-star-four-points', text: mine?.group || r?.from || '', strong: true },
      { key: 'at', icon: 'mdi-stairs-up', text: mine?.level || r?.level ? t('ruleInfo.atLevel', { n: mine?.level ?? r?.level }) : '' },
    ].filter(f => f.text)
  })
  return { loaded, detail, condition, spells, official, facts }
}
