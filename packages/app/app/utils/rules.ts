import { RULE_LOOKS, ruleKey, type RuleIndexData, type RuleKind, type RuleRef, type SheetAbility } from '~~/types/abilities'
import { CONDITIONS } from '~~/types/combat-conditions'
import type { Term } from './gameTerms'

/** The condition a name stands for, with the DM's own name, colour and reminder */
export const conditionOf = (ref: RuleRef) => ref.kind === 'condition' ? CONDITIONS.find(c => ruleKey(c.name) === ruleKey(ref.name) || c.key === ruleKey(ref.name)) : undefined

export function ruleLook(ref: RuleRef): { icon: string, color: string } {
  return conditionOf(ref) ?? (ref.level === undefined ? RULE_LOOKS[ref.kind ?? 'feature'] : RULE_LOOKS.spell)
}

/** Their spells of one level, or their features under one heading, in the sheet's order */
export function groupAbilities(abilities: SheetAbility[]): Array<{ key: string, kind: 'feature' | 'spell', level: number | null, list: SheetAbility[] }> {
  const out = new Map<string, { key: string, kind: 'feature' | 'spell', level: number | null, list: SheetAbility[] }>()
  for (const a of abilities) {
    const key = a.kind === 'spell' ? `spells-${a.level ?? ''}` : a.group
    const g = out.get(key) ?? { key, kind: a.kind, level: a.kind === 'spell' ? a.level : null, list: [] }
    out.set(key, g)
    g.list.push(a)
  }
  return [...out.values()].sort((a, b) => a.kind === b.kind ? (a.kind === 'spell' ? (a.level ?? 99) - (b.level ?? 99) : 0) : a.kind === 'spell' ? 1 : -1)
}

export interface RuleNames { match: RegExp | null, find: Map<string, Term> }

/**
 * Names of spells and abilities, ready to be found in text. Two words or more
 * ("Misty Step") count anywhere; one word ("Shield", "Light") only after "cast".
 * Official class features only count when a champion has them: "Second Wind" fits
 * a sentence too easily otherwise.
 */
export function buildRuleNames(index: RuleIndexData): RuleNames {
  const find = new Map<string, Term>()
  const add = (name: string, kind: RuleKind) => {
    if (name.length < 3 || !/^\p{Lu}/u.test(name) || find.has(name)) return
    find.set(name, { kind: 'rule', ...RULE_LOOKS[kind], rule: { name, kind: kind === 'feature' ? undefined : kind } })
  }
  for (const c of index.champions) for (const a of c.abilities) for (const n of a.name.split(' / ')) add(n, a.kind)
  for (const n of index.notes) add(n, 'feature')
  for (const [name, kind] of index.official) if (kind === 'spell') add(name, kind)
  const words = (many: boolean) => [...find.keys()].filter(n => /[\s/]/.test(n) === many).sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const parts = [words(true) && `(?<![\\p{L}\\p{N}])(?:${words(true)})(?![\\p{L}\\p{N}])`, words(false) && `(?<=\\b[Cc]ast(?:s|ing)?\\s(?:the\\s)?)(?:${words(false)})(?![\\p{L}\\p{N}])`].filter(Boolean)
  return { find, match: parts.length ? new RegExp(parts.join('|'), 'gu') : null }
}
