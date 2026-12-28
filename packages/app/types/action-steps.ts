// An action or spell broken into the steps of using it, so the combat view can walk the DM through it.

import { CONDITIONS } from './combat-conditions'
import type { CombatResources } from './encounter'
import type { OfficialRule } from './abilities'
import type { StatBlock } from './statblock'

export type ActionCost = 'action' | 'bonus' | 'reaction' | 'free' | 'legendary'

export type ActionStep
  = | { kind: 'attack', bonus: number }
    | { kind: 'save', ability: string, dc: number, half: boolean }
    | { kind: 'damage', dice: string, type?: string | null }
    | { kind: 'heal', dice: string }
    | { kind: 'condition', condition: string, rounds?: number | null }
    | { kind: 'note', text: string }

export interface ActionPlan {
  name: string
  cost: ActionCost
  /** Spell level (0 = cantrip, null = not a spell) */
  level?: number | null
  concentration?: boolean
  /** How many targets (0 = self / area, null = one) */
  targets?: number | null
  /** Multiattack: how many attacks it gives */
  attacks?: number | null
  /** Limited uses: "2/Day", "Recharge 5-6" */
  limit?: string | null
  steps: ActionStep[]
  /** Where it came from: parsed from text, or read by the AI */
  source: 'text' | 'ai'
}

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 }
const ABILITIES: Record<string, string> = { strength: 'Str', dexterity: 'Dex', constitution: 'Con', intelligence: 'Int', wisdom: 'Wis', charisma: 'Cha', str: 'Str', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Wis', cha: 'Cha' }
const DAMAGE_TYPES = 'acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder'

/** Reads a stat block feature ("Scimitar: +5 to hit, 1d6 + 3 slashing") into steps. Good for weapons and simple abilities. */
export function planFromText(name: string, text: string, cost: ActionCost): ActionPlan {
  const steps: ActionStep[] = []
  const t = text.replace(/−/g, '-')
  const plan: ActionPlan = { name, cost, steps, source: 'text' }

  const multi = /multiattack/i.test(name) ? t.match(/makes\s+(\w+)\s+(?:melee\s+|ranged\s+|weapon\s+)?attacks?/i) : null
  if (multi) {
    plan.attacks = WORDS[multi[1]!.toLowerCase()] ?? (Number(multi[1]) || 2)
    steps.push({ kind: 'note', text: t })
    return plan
  }

  const hit = t.match(/([+-]\s?\d+)\s*to hit/i)
  if (hit) steps.push({ kind: 'attack', bonus: Number(hit[1]!.replace(/\s/g, '')) })

  const save = t.match(/DC\s*(\d+)\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|Str|Dex|Con|Int|Wis|Cha)\b/i)
    ?? t.match(/(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|Str|Dex|Con|Int|Wis|Cha)\s+sav(?:e|ing throw)[^.]*?DC\s*(\d+)/i)
  if (save) {
    const [dc, ab] = /^\d/.test(save[1]!) ? [save[1]!, save[2]!] : [save[2]!, save[1]!]
    steps.push({ kind: 'save', ability: ABILITIES[ab.toLowerCase()] ?? ab, dc: Number(dc), half: /half/i.test(t) })
  }
  else {
    const bare = t.match(/\b(Str|Dex|Con|Int|Wis|Cha|Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+save/i)
    if (bare) steps.push({ kind: 'save', ability: ABILITIES[bare[1]!.toLowerCase()] ?? bare[1]!, dc: 0, half: /half/i.test(t) })
  }

  const heals = /regain|heal/i.test(t)
  const seen = new Set<string>()
  for (const m of t.matchAll(new RegExp(`(\\d+d\\d+(?:\\s*[+-]\\s*\\d+)?)\\s*\\)?\\s*(${DAMAGE_TYPES})?`, 'gi'))) {
    const dice = m[1]!.replace(/\s/g, '')
    if (seen.has(dice)) continue
    seen.add(dice)
    if (heals && !m[2]) steps.push({ kind: 'heal', dice })
    else steps.push({ kind: 'damage', dice, type: m[2]?.toLowerCase() ?? null })
  }

  for (const c of CONDITIONS) {
    if (new RegExp(`\\b(knocked\\s+)?${c.key}\\b`, 'i').test(t)) steps.push({ kind: 'condition', condition: c.name })
  }
  if (/concentration/i.test(t)) plan.concentration = true
  const limit = name.match(/\(([^)]*(?:day|recharge|rest)[^)]*)\)/i) ?? t.match(/(\d+\s*uses?\s*per\s*(?:long|short)\s*rest|\d+\/day)/i)
  if (limit) plan.limit = limit[1]!.trim()
  if (!steps.length) steps.push({ kind: 'note', text: t })
  return plan
}

/** "Magic Missile, Ice Knife, Chromatic Orb" → spell names, from a "Spells" line on a stat block */
export function spellNames(text: string): string[] {
  return text
    .replace(/\([^)]*\)/g, '')
    .split(/[,;/]|\band\b/)
    .map(s => s.replace(/^[^:]*:\s*/, '').replace(/[.*_]/g, '').replace(/^[\s–—-]+|[\s–—-]+$/g, ''))
    .filter(s => s.length > 1 && s.length < 40)
}

/** One line of a spell list: "3/day each", "1st level (3 slots)", "At will" */
export interface SpellSection { label: string, /** 0 = cantrip, null = it doesn't say */ level: number | null, perDay: number | null, names: string[] }
/**
 * Spells out of a Spellcasting trait or a Spells line:
 * "Wisdom (spell save DC 15). At will: sacred flame (2d8), command. 3/day each: hold person, spiritual weapon."
 * `intro` is what stands before the list, `after` what comes behind it.
 */
export function spellSections(text: string, plainList = false): { intro: string, sections: SpellSection[], after: string } {
  const label = /(at will|\d+\s*\/\s*day(?:\s*each)?|cantrips?(?:\s*\([^)]*\))?|\d+(?:st|nd|rd|th)[- ]level(?:\s*\([^)]*\))?|\d+(?:st|nd|rd|th)(?:\s*\([^)]*\))?)\s*:/gi
  const marks = [...text.matchAll(label)]
  if (!marks.length) return plainList ? { intro: '', sections: [{ label: '', level: null, perDay: null, names: spellNames(text.split(/\.\s+(?=[A-Z])/)[0]!) }], after: '' } : { intro: text, sections: [], after: '' }
  let after = ''
  const sections = marks.map((m, i) => {
    const body = text.slice(m.index + m[0].length, marks[i + 1]?.index ?? text.length)
    const list = body.split(/\.\s+(?=[A-Z])/)[0]!
    if (i === marks.length - 1) after = body.slice(list.length + 1).trim()
    const said = m[1]!
    return {
      label: said.charAt(0).toUpperCase() + said.slice(1),
      level: /cantrip/i.test(said) ? 0 : Number(said.match(/^(\d+)(?:st|nd|rd|th)/i)?.[1]) || null,
      perDay: Number(said.match(/^(\d+)\s*\/\s*day/i)?.[1]) || null,
      names: spellNames(list),
    }
  })
  return { intro: text.slice(0, marks[0]!.index).replace(/[\s–—-]+$/, ''), sections, after }
}

/** Reads an official spell into steps. A bonus or DC of 0 and "+mod" are the caster's own. `casterLevel` raises cantrips. */
export function planFromSpell(rule: Pick<OfficialRule, 'name' | 'text' | 'level' | 'cast' | 'conc'>, casterLevel = 1): ActionPlan {
  const steps: ActionStep[] = []
  // What it does at its own level; the rest is about higher ones
  const [does, more = ''] = rule.text.split(/\n?\s*(?:\*\*Higher levels|Cantrip Upgrade|Using a Higher-Level Spell Slot|At Higher Levels)/, 2) as [string, string?]
  if (/\b(?:melee|ranged) spell attack\b/i.test(does)) steps.push({ kind: 'attack', bonus: 0 })
  const save = does.match(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throws?\b/i)
  if (save) steps.push({ kind: 'save', ability: ABILITIES[save[1]!.toLowerCase()]!, dc: 0, half: /half (?:as much|the)? ?(?:initial )?damage/i.test(does) })
  const better = rule.level === 0 ? [...more.matchAll(/(\d+)\s*\((\d+d\d+)\)/g)].filter(m => Number(m[1]) <= casterLevel).at(-1)?.[2] : undefined
  const hurt = [...does.matchAll(new RegExp(`(\\d+d\\d+(?:\\s*\\+\\s*\\d+)?)\\s+(${DAMAGE_TYPES})\\s+damage`, 'gi'))]
  for (const [i, m] of hurt.entries()) {
    if (hurt.findIndex(x => x[0].toLowerCase() === m[0].toLowerCase()) === i) steps.push({ kind: 'damage', dice: i === 0 && better ? better : m[1]!.replace(/\s/g, ''), type: m[2]!.toLowerCase() })
  }
  const heal = does.match(/regains?[^.]*?(\d+d\d+)( plus your spellcasting ability modifier)?/i)
  if (heal) steps.push({ kind: 'heal', dice: `${heal[1]}${heal[2] ? '+mod' : ''}` })
  if (save) {
    for (const c of CONDITIONS) if (new RegExp(`\\b${c.key} condition\\b`, 'i').test(does)) steps.push({ kind: 'condition', condition: c.name })
  }
  if (!steps.length) steps.push({ kind: 'note', text: does.trim() })
  const cost: ActionCost = /bonus/i.test(rule.cast ?? '') ? 'bonus' : /reaction/i.test(rule.cast ?? '') ? 'reaction' : 'action'
  return { name: rule.name, cost, level: rule.level ?? null, concentration: !!rule.conc, steps, source: 'text' }
}

/** Spell slots from text like "Slots: 1st x4, 2nd x3" or "1st level (2 slots)" */
export function slotsFromText(text: string): Record<string, { max: number, used: number }> {
  const slots: Record<string, { max: number, used: number }> = {}
  for (const m of text.matchAll(/(\d)(?:st|nd|rd|th)(?:\s*level)?\s*(?:x\s*(\d+)|\((\d+)\s*slots?\))/gi)) {
    slots[m[1]!] = { max: Number(m[2] ?? m[3]), used: 0 }
  }
  return slots
}

/** Slots and limited uses written into a stat block: "(2/day)", "2 uses per long rest", "3/day each: hold person, …" */
export function resourcesFromBlock(b: StatBlock | null | undefined): CombatResources {
  const features = [...(b?.actions ?? []), ...(b?.bonus_actions ?? []), ...(b?.traits ?? [])]
  const uses: CombatResources['uses'] = {}
  for (const f of features) {
    const m = `${f.name} ${f.text}`.match(/\((\d+)\s*\/\s*(?:day|short rest|long rest)\)|(\d+)\s*uses?\s*per/i)
    if (m) uses[f.name.replace(/\s*\(.*\)/, '')] = { max: Number(m[1] ?? m[2]), used: 0 }
  }
  const spelly = [...(b?.actions ?? []), ...(b?.traits ?? [])].filter(f => /^(spells?|cantrips?)\b/i.test(f.name) || /spellcasting/i.test(f.name))
  for (const f of spelly) {
    for (const m of f.text.matchAll(/(\d+)\s*\/\s*day(?:\s*each)?\s*:\s*([^.]*)/gi)) {
      for (const n of spellNames(m[2]!)) {
        const name = n.charAt(0).toUpperCase() + n.slice(1)
        if (!uses[name]) uses[name] = { max: Number(m[1]), used: 0 }
      }
    }
  }
  return { slots: slotsFromText([...(b?.traits ?? []), ...(b?.actions ?? [])].map(f => `${f.name} ${f.text}`).join('\n')), uses }
}

/** Roll dice like "2d6+3" */
export function rollDice(expr: string): number {
  const m = expr.replace(/\s/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/i)
  if (!m) return Number(expr) || 0
  let total = Number(m[3] || 0)
  for (let i = 0; i < (Number(m[1]) || 1); i++) total += 1 + Math.floor(Math.random() * Number(m[2]))
  return Math.max(0, total)
}
