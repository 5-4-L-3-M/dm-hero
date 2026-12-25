import { CONDITIONS } from '~~/types/combat-conditions'
import type { RuleRef } from '~~/types/abilities'
import { firstName } from '~~/types/names'
import type { RuleNames } from './rules'
import type { InlinePart } from './formattedText'

/** What a piece of text is, so it can stand out: a colour and usually an icon */
export interface Term { kind: 'dice' | 'check' | 'condition' | 'money' | 'rule' | 'edge', color: string, icon: string, rule?: RuleRef }

/** null = the theme's own main colour */
export const DAMAGE: Record<string, { color: string, icon: string }> = {
  acid: { color: '#9ab53a', icon: 'mdi-flask' },
  bludgeoning: { color: '#a08b76', icon: 'mdi-hammer' },
  cold: { color: '#5fb4d6', icon: 'mdi-snowflake' },
  fire: { color: '#e5704b', icon: 'mdi-fire' },
  force: { color: '#c05fae', icon: 'mdi-flare' },
  lightning: { color: '#4f8fe0', icon: 'mdi-lightning-bolt' },
  necrotic: { color: '#5e9c76', icon: 'mdi-skull' },
  piercing: { color: '#a08b76', icon: 'mdi-arrow-projectile' },
  poison: { color: '#5fa84d', icon: 'mdi-bottle-tonic-skull' },
  psychic: { color: '#d563a0', icon: 'mdi-brain' },
  radiant: { color: '#e0b43a', icon: 'mdi-white-balance-sunny' },
  slashing: { color: '#a08b76', icon: 'mdi-sword' },
  thunder: { color: '#7a5cc0', icon: 'mdi-volume-high' },
}
const DICE_COLOR = '#d19a2a'
const CHECK_COLOR = '#4f8fe0'
export const COINS: Record<string, string> = { gp: '#e0b43a', sp: '#a9b4bf', cp: '#c0764a', pp: '#c9c3dd', ep: '#b8c08a' }

const ABILITY = '(?:Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)'
const SHORT = '(?:STR|DEX|CON|INT|WIS|CHA)'
const SAVE = '(?:saving throws?|saves?|checks?)'
const termsWith = (conditions: string) => new RegExp([
  `(?<check>\\bDC\\s?\\d{1,2}(?:\\s+(?:${ABILITY}|${SHORT})(?:\\s*\\([A-Z][a-z ]+\\))?(?:\\s+${SAVE})?)?\\b|\\b(?:${ABILITY}|${SHORT})(?:\\s*\\([A-Z][a-z ]+\\))?\\s+${SAVE}\\b|\\b${SHORT}(?:\\s?\\d{1,2})?(?:\\s?\\([+-]\\d\\))?(?!\\w))`,
  `(?<dice>\\b\\d{0,2}d(?:4|6|8|10|12|20|100)\\b(?:\\s?[+-]\\s?\\d+)?(?:\\s+(?:${Object.keys(DAMAGE).map(k => `[${k[0]!.toUpperCase()}${k[0]}]${k.slice(1)}`).join('|')})(?:\\s+damage)?)?)`,
  '(?<money>\\b\\d[\\d,]*\\s?(?:gp|sp|cp|pp|ep)\\b)',
  `(?<condition>\\b(?:${conditions})\\b)`,
  '(?<edge>\\b(?:[Dd]is)?[Aa]dvantage\\b)',
].join('|'), 'g')
// Built again only when the DM adds or renames a condition
let built = { words: '', match: /$^/g }
function terms(): RegExp {
  const words = CONDITIONS.flatMap(c => [c.key, c.name.toLowerCase(), c.name]).filter((w, i, all) => all.indexOf(w) === i).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  if (built.words !== words) built = { words, match: termsWith(words) }
  return built.match
}
/** "prone to lying" isn't a condition: the line has to be about rules */
const RULES = /\bDC\s?\d|\d*d\d|\bsav(?:e|ing)\b|\bcondition\b/i

/**
 * "Takes 2d6 fire damage (DC 15 CON save)" → the same text, with its terms marked.
 * `isRules`: the text explains rules, so "prone" is the condition and "advantage" the dice.
 */
export function splitTerms(text: string, isRules = false): Array<{ text: string, term?: Term }> {
  const out: Array<{ text: string, term?: Term }> = []
  const rules = isRules || RULES.test(text)
  let last = 0
  for (const m of text.matchAll(terms())) {
    const g = m.groups!
    if ((g.condition && !rules) || (g.edge && !isRules)) continue
    let term: Term
    if (g.check) term = { kind: 'check', color: CHECK_COLOR, icon: /sav/i.test(g.check) ? 'mdi-shield-half-full' : /DC|check|\)?\s[a-z]/.test(g.check) ? 'mdi-target' : '' }
    else if (g.dice) {
      const hit = DAMAGE[g.dice.toLowerCase().match(/[a-z]{4,}/)?.[0] ?? '']
      term = { kind: 'dice', color: hit?.color ?? DICE_COLOR, icon: hit?.icon ?? 'mdi-dice-d20-outline' }
    }
    else if (g.money) term = { kind: 'money', color: COINS[g.money.slice(-2)]!, icon: 'mdi-circle-multiple' }
    else if (g.edge) term = /^dis/i.test(g.edge) ? { kind: 'edge', color: '#d9534f', icon: 'mdi-chevron-double-down' } : { kind: 'edge', color: '#3fa777', icon: 'mdi-chevron-double-up' }
    else {
      const c = CONDITIONS.find(x => x.key === g.condition || x.name.toLowerCase() === g.condition!.toLowerCase())!
      term = { kind: 'condition', color: c.color, icon: c.icon, rule: { name: c.name, kind: 'condition' } }
    }
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    out.push({ text: m[0], term })
    last = m.index + m[0].length
  }
  if (last < text.length || !out.length) out.push({ text: text.slice(last) })
  return out
}

export interface NameIndex { match: RegExp | null, find: Map<string, { type: string, id: number }> }

/** Names that are also ordinary first words of a sentence; [[links]] still work for them */
const EVERYDAY = new Set(['Will', 'May', 'Hope', 'Grace', 'Rose', 'Faith', 'Mercy', 'Art', 'Mark', 'Bill', 'Page', 'Dawn', 'The', 'He', 'She', 'It', 'No', 'So', 'If', 'In', 'On', 'At', 'To', 'We', 'Me', 'My', 'An', 'As', 'Do', 'Go'])

/**
 * Everything that has a page, ready to be found in text. Champions are also
 * found by their first name, and so is the `cast` of a scene. A name two entries share is left alone.
 */
export function buildNameIndex(entities: Array<{ id: number, name: string, type: string }>, cast: Array<{ id: number, name: string, type: string }> = []): NameIndex {
  const find = new Map<string, { type: string, id: number }>()
  const twice = new Set<string>()
  const add = (name: string, e: { id: number, type: string }) => {
    if (name.length < 2 || !/^\p{Lu}/u.test(name) || EVERYDAY.has(name)) return
    if (find.has(name)) twice.add(name)
    find.set(name, { type: e.type.toLowerCase(), id: e.id })
  }
  for (const e of entities) add(e.name.trim(), e)
  for (const e of entities) {
    const first = e.name.trim().split(/\s+/)[0]!
    if (e.type === 'Player' && first !== e.name.trim() && !find.has(first)) add(first, e)
  }
  const taken = new Set(find.keys())
  for (const e of cast) {
    const first = firstName(e.name).split(' ').at(-1)!
    if (e.type === 'NPC' && !taken.has(first)) add(first, e)
  }
  for (const n of twice) find.delete(n)
  const names = [...find.keys()].sort((a, b) => b.length - a.length).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return { find, match: names.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null }
}

/**
 * Marks names and game terms in one line. Each entry is linked the first time
 * it comes up (`seen` carries that across lines), so a page of text stays calm.
 * Spells and abilities (`rules`) work the same way.
 */
export function decorate(parts: InlinePart[], names: NameIndex, seen: Set<number>, rules?: { names: RuleNames, seen: Set<string> }, isRules = false): InlinePart[] {
  const out: InlinePart[] = []
  for (const part of parts) {
    if (part.link) {
      seen.add(part.link.id)
      out.push(part)
      continue
    }
    const terms = (text: string) => {
      for (const t of splitTerms(text, isRules)) if (t.text) out.push({ ...part, ...t })
    }
    const plain = (text: string) => {
      let from = 0
      for (const m of rules?.names.match ? text.matchAll(rules.names.match) : []) {
        const term = rules!.names.find.get(m[0])!
        if (rules!.seen.has(m[0])) continue
        rules!.seen.add(m[0])
        if (m.index > from) terms(text.slice(from, m.index))
        out.push({ ...part, text: m[0], term })
        from = m.index + m[0].length
      }
      if (from < text.length || !text) terms(text.slice(from))
    }
    let last = 0
    if (names.match) {
      for (const m of part.text.matchAll(names.match)) {
        const link = names.find.get(m[0])!
        if (seen.has(link.id)) continue
        seen.add(link.id)
        if (m.index > last) plain(part.text.slice(last, m.index))
        out.push({ ...part, text: m[0], link })
        last = m.index + m[0].length
      }
    }
    if (last < part.text.length || !part.text) plain(part.text.slice(last))
  }
  return out
}
