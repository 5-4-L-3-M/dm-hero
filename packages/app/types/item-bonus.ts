// What an item does for the numbers of whoever wears it. The DM's own list on the item
// (`metadata.bonuses`) wins; without one it's read from the text ("Your Strength score is
// 19 while you wear these gauntlets."). AC is in armor.ts.

import { ABILITIES, DEFAULT_CHECKS, type Ability } from './checks'
import { itemKind } from './item-kinds'
import { readCharacterInfo, totalLevel } from './player'
import { castingAbilities, castingNumbers, followSheet, modifierOf, proficiencyOf, type Sheet } from './sheet'
import type { StatFeature } from './statblock'

export const SKILL_KEYS = ['acrobatics', 'animal_handling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleight_of_hand', 'stealth', 'survival']
export const BONUS_KEYS = [...ABILITIES, 'saves', ...ABILITIES.map(a => `save_${a}`), 'skills', ...SKILL_KEYS, 'hp', 'speed', 'initiative', 'proficiency', 'attack', 'damage', 'spell'] as string[]
/** `set`: an ability score becomes this number, unless it's higher already. `max`: adding stops there. */
export interface ItemBonus { key: string, n: number, set?: boolean, max?: number }
export interface BonusItem { item_id: number, name: string, item_type: string | null, description: string | null, bonuses: ItemBonus[] | null, equipped: boolean, missing?: unknown }

export const isAbility = (key: string): key is Ability => (ABILITIES as readonly string[]).includes(key)
export function cleanBonuses(raw: unknown): ItemBonus[] | null {
  if (!Array.isArray(raw)) return null
  return raw.flatMap((b): ItemBonus[] => {
    const n = Math.round(Number(b?.n))
    if (!BONUS_KEYS.includes(b?.key) || !Number.isFinite(n) || Math.abs(n) > 200) return []
    const set = !!b.set && isAbility(b.key)
    return n || set ? [{ key: b.key, n, ...(set ? { set } : {}), ...(Number(b.max) > 0 && !set ? { max: Number(b.max) } : {}) }] : []
  }).slice(0, 20)
}

const FULL: Record<string, Ability> = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' }
const ABILITY = '(strength|dexterity|constitution|intelligence|wisdom|charisma)'
// Only what always counts while it's on
const SOMETIMES = /\buntil\b|\breaction\b|\bagainst\b|bonus action|next turn|\bonce\b|\bexpend|\bcharges?\b|\bif\b|\bwhen\b|\bfor (?:the next )?\d|\bfor (?:one|an?) (?:minute|hour)|or higher|at least|requires?\b/i

/** What "+1 bonus to …" is about */
function targets(text: string): string[] {
  const t = text.toLowerCase()
  const out = new Set<string>()
  const abilities = [...t.matchAll(new RegExp(ABILITY, 'g'))].map(m => FULL[m[1]!]!)
  if (/sav(?:e|es|ing throws?)\b(?! dc)/.test(t)) (abilities.length ? abilities.map(a => `save_${a}`) : ['saves']).forEach(k => out.add(k))
  const skills = SKILL_KEYS.filter(k => t.includes(k.replaceAll('_', ' ')))
  skills.forEach(k => out.add(k))
  if (/ability checks/.test(t) && !abilities.length && !skills.length) out.add('skills')
  if (/\bspell/.test(t)) out.add('spell')
  // "attack and damage rolls", but not with one kind of weapon only
  else if (!/ranged|bows?\b|unarmed|melee|thrown/.test(t)) {
    if (/\battack/.test(t)) out.add('attack')
    if (/\bdamage/.test(t)) out.add('damage')
  }
  if (/initiative/.test(t)) out.add('initiative')
  if (/proficiency bonus/.test(t)) out.add('proficiency')
  if (/hit point/.test(t)) out.add('hp')
  if (/\bspeed\b/.test(t)) out.add('speed')
  // "+2 to Strength", not "+2 to Strength saves" or "to Dexterity (Stealth) checks"
  if (abilities.length && !out.size && !/check/.test(t)) abilities.forEach(a => out.add(a))
  return [...out]
}

export function bonusesInText(description: string | null): ItemBonus[] {
  const out: ItemBonus[] = []
  const add = (key: string, n: number, more: Partial<ItemBonus> = {}) => {
    if (n && !out.some(b => b.key === key)) out.push({ key, n, ...more })
  }
  for (const s of (description ?? '').replace(/<[^>]+>|[*_]/g, '').split(/[.;\n]/)) {
    if (SOMETIMES.test(s)) continue
    for (const m of s.matchAll(new RegExp(`${ABILITY}(?: score)? (?:is|becomes) (\\d+)`, 'gi'))) add(FULL[m[1]!.toLowerCase()]!, Number(m[2]), { set: true })
    const max = Number(s.match(/maximum of (\d+)/i)?.[1]) || undefined
    for (const m of s.matchAll(new RegExp(`${ABILITY}(?: score)? (?:increases|is increased) by (\\d+)`, 'gi'))) add(FULL[m[1]!.toLowerCase()]!, Number(m[2]), max ? { max } : {})
    const hp = s.match(/(?:hit points? maximum|maximum hit points?|max(?:imum)? hp) (?:increases|is increased) by (\d+)(?! ?[×x*]|d)/i)
    if (hp) add('hp', Number(hp[1]))
    const speed = s.match(/speed (?:increases|is increased) by (\d+)/i)
    if (speed) add('speed', Number(speed[1]))
    // Each "+1 … to …" up to the next one
    const parts = s.split(/(?=[+−-]\d+ )/)
    for (const p of parts) {
      const m = p.match(/^([+−-])(\d+)(?:[- ](?:feet|foot|ft))?(?: bonus| penalty)? (?:to|on|in) (.+)/i)
      if (m) for (const key of targets(m[3]!)) add(key, (m[1] === '+' ? 1 : -1) * Number(m[2]), isAbility(key) && max ? { max } : {})
    }
  }
  return out
}

/** What this item adds while it's on */
export function bonusesOf(item: Pick<BonusItem, 'name' | 'item_type' | 'description' | 'bonuses'>): ItemBonus[] {
  if (item.bonuses) return item.bonuses
  const kind = itemKind(item.item_type, item.name)
  if (kind === 'potion') return []
  const read = bonusesInText(item.description)
  // "Longsword +1" says it all
  const magic = kind === 'weapon' ? Number(item.name.match(/(?:^|[\s(])\+([1-3])\b/)?.[1]) || 0 : 0
  if (magic && !read.length) return [{ key: 'attack', n: magic }, { key: 'damage', n: magic }]
  return read
}

// --- On and off -------------------------------------------------------------------
type Values = Record<string, unknown>
const num = (v: unknown): number | null => {
  const n = v && typeof v === 'object' ? (v as { value?: unknown }).value : v
  return n === null || n === undefined || n === '' || Number.isNaN(Number(n)) ? null : Number(n)
}
const written = (v: unknown): number | null => {
  const m = String(v ?? '').match(/[+-]?\d+/)
  return m ? Number(m[0]) : null
}
const signed = (n: number) => (n >= 0 ? `+${n}` : String(n))
/** A number on the profile, written the way it was: "30 ft", "+3", 38 */
const rewrite = (was: unknown, n: number) => (typeof was === 'string' ? was.replace(/[+-]?\d+/, m => (/^[+-]/.test(m) ? signed(n) : String(n))) : n)
const PROFILE = ['hp', 'speed', 'initiative', 'passive_perception', 'proficiency'] as const

export interface WornBonuses { sig: string, list: Array<ItemBonus & { weapon?: string }> }
export function wornBonuses(bag: BonusItem[]): WornBonuses {
  const list = bag.filter(i => i.equipped && !i.missing).flatMap((i) => {
    const weapon = itemKind(i.item_type, i.name) === 'weapon' ? i.name : undefined
    // A magic weapon's bonus is only for the weapon itself
    return bonusesOf(i).map(b => ({ ...b, ...(weapon && ['attack', 'damage'].includes(b.key) ? { weapon } : {}) }))
  })
  return { list, sig: list.map(b => `${b.key}${b.set ? '=' : ':'}${b.n}${b.max ? `<${b.max}` : ''}${b.weapon ?? ''}`).sort().join(',') }
}

/** The sheet with these on (or, with `times` -1, without what they added) */
function wear(sheet: Sheet, list: ItemBonus[], times: 1 | -1 = 1): Sheet {
  const values: Values = { ...sheet.values }
  const metadata: Values = { ...sheet.metadata }
  const sum = (...keys: string[]) => times * list.filter(b => !b.set && keys.includes(b.key)).reduce((n, b) => n + b.n, 0)

  for (const a of ABILITIES) {
    const was = num(values[a])
    if (!was) continue
    const mine = list.filter(b => b.key === a)
    let score = was
    for (const b of mine.filter(b => !b.set)) score = times === -1 ? score - b.n : b.max ? Math.max(score, Math.min(b.max, score + b.n)) : score + b.n
    if (times === 1) score = Math.max(score, ...mine.filter(b => b.set).map(b => b.n))
    if (score === was) continue
    const v = values[a]
    values[a] = v && typeof v === 'object' ? { ...v, value: score } : score
  }
  const more = sum('proficiency')
  if (more) metadata.proficiency = signed((proficiencyOf(metadata) ?? 0) + more)
  // Saves, skills, initiative and passive Perception follow the scores
  const out = followSheet(sheet, { metadata, values })

  for (const key of [...ABILITIES.map(a => `save_${a}`), ...SKILL_KEYS]) {
    const was = num(out.values[key])
    const extra = sum(key, key.startsWith('save_') ? 'saves' : 'skills')
    if (was === null || !extra) continue
    // 0 = never filled in: it was showing the bare modifier
    const skill = !key.startsWith('save_')
    const check = DEFAULT_CHECKS.find(c => c.key === key.replaceAll('_', '-'))?.ability
    out.values[key] = (skill && was === 0 && check ? modifierOf(out.values, check) : was) + extra
  }
  const spell = sum('spell')
  if (spell) out.values._spell_bonus = (Number(out.values._spell_bonus) || 0) + spell

  const level = totalLevel(readCharacterInfo(metadata)) ?? 0
  const change: Record<string, number> = {
    hp: sum('hp') + level * (modifierOf(out.values, 'con') - modifierOf(sheet.values, 'con')),
    speed: sum('speed'),
    initiative: sum('initiative'),
    passive_perception: sum('perception', 'skills'),
  }
  for (const [key, d] of Object.entries(change)) {
    const was = written(out.metadata[key])
    if (d && was !== null) out.metadata[key] = rewrite(out.metadata[key], key === 'hp' ? Math.max(1, was + d) : was + d)
  }
  return out
}

/** How much every number was moved, so it can be taken off again; null = was never filled in */
type Moved = Record<string, number | null>
export interface ItemRecord { sig: string, moved: Moved }
const recordOf = (raw: unknown): ItemRecord | null => (raw && typeof raw === 'object' && typeof (raw as ItemRecord).sig === 'string' ? { sig: (raw as ItemRecord).sig, moved: (raw as ItemRecord).moved ?? {} } : null)

function without(sheet: Sheet): Sheet {
  const values: Values = { ...sheet.values }
  const metadata: Values = { ...sheet.metadata }
  for (const [key, d] of Object.entries(recordOf(values._items)?.moved ?? {})) {
    const n = num(values[key])
    if (n === null) continue
    if (d === null) values[key] = 0
    else if (values[key] && typeof values[key] === 'object') values[key] = { ...values[key], value: n - d }
    else values[key] = n - d
  }
  if (!values._spell_bonus) delete values._spell_bonus
  for (const a of ABILITIES) {
    const v = values[a]
    if (v && typeof v === 'object' && num(v) !== num(sheet.values[a])) values[a] = { ...v, modifier: modifierOf(values, a) }
  }
  for (const [key, d] of Object.entries(recordOf(metadata.item_bonus)?.moved ?? {})) {
    const n = written(metadata[key])
    if (n !== null && d) metadata[key] = rewrite(metadata[key], n - d)
  }
  delete values._items
  delete metadata.item_bonus
  return { metadata, values }
}
function moved(from: Sheet, to: Sheet): { values: Moved, metadata: Moved } {
  const values: Moved = {}
  for (const key of Object.keys(to.values)) {
    const [a, b] = [num(from.values[key]) ?? (key === '_spell_bonus' ? 0 : null), num(to.values[key])]
    if (a !== null && b !== null && a !== b && !['hp', 'ac', 'speed'].includes(key)) values[key] = a === 0 && SKILL_KEYS.includes(key) ? null : b - a
  }
  const metadata: Moved = {}
  for (const key of PROFILE) {
    const [a, b] = [written(from.metadata[key]), written(to.metadata[key])]
    if (a !== null && b !== null && a !== b) metadata[key] = b - a
  }
  return { values, metadata }
}

export interface ItemsSettled extends Sheet { before: Sheet, list: WornBonuses['list'], first: boolean }
/**
 * The sheet after a bag changed: what the old items added comes off, what the new ones add goes
 * on. The first look only remembers: numbers that were typed in are taken to have it in already.
 * null = nothing to do.
 */
export function settleBonuses(sheet: Sheet, worn: WornBonuses): ItemsSettled | null {
  const mine = recordOf(sheet.metadata.item_bonus)
  const theirs = recordOf(sheet.values._items)
  const filled = Object.keys(sheet.values).length > 0
  if (mine?.sig === worn.sig && (!filled || (theirs?.sig ?? '') === worn.sig)) return null
  const first = !mine && !theirs
  const before = without(sheet)
  const [from, to] = first ? [wear(before, worn.list, -1), before] : [before, wear(before, worn.list)]
  const change = moved(from, to)
  return {
    before: from,
    list: worn.list,
    first,
    metadata: { ...to.metadata, item_bonus: { sig: worn.sig, moved: change.metadata } },
    values: worn.sig && filled ? { ...to.values, _items: { sig: worn.sig, moved: change.values } } : to.values,
  }
}

// --- Attack lines -----------------------------------------------------------------
export interface AttackShift { name: string, hit: number, damage: number, dc: number }
const HIT = /([+-]\d+)( to hit)/i
const FINESSE = /dagger|dart|rapier|scimitar|short ?sword|whip/i
const RANGED = /bow|sling|blowgun|pistol|musket|flintlock|rifle/i
const MELEE = /sword|axe|mace|hammer|maul|spear|lance|halberd|glaive|pike|trident|javelin|flail|morningstar|club|quarterstaff|staff|sickle|unarmed|blade\b|knife|cutlass/i
const base = (name: string) => name.replace(/\(?\+\d\)?/g, '').trim().toLowerCase()

/** The dice after "to hit", and the same bonus on its other dice: "1d8 + 3 (or 1d10 + 3 two-handed)" */
function shiftDamage(text: string, d: number): string {
  const at = text.search(HIT)
  if (!d || at < 0) return text
  let first: number | null = null
  return text.slice(0, at) + text.slice(at).replace(/(\d*d\d+)(?:(\s*)([+-])\s*(\d+)(?!\d*d))?/gi, (all, dice: string, _s, sign?: string, n?: string) => {
    const now = n ? (sign === '-' ? -1 : 1) * Number(n) : 0
    if (first === null) first = now
    else if (now !== first || !first) return all
    const next = now + d
    return next ? `${dice} ${next > 0 ? '+' : '-'} ${Math.abs(next)}` : dice
  })
}
const shiftHit = (text: string, d: number) => (d ? text.replace(HIT, (_a, n: string, rest: string) => signed(Number(n) + d) + rest) : text)

/** How far each attack moves with the items on */
export function attackShifts(actions: StatFeature[], { before, metadata, values, list }: Pick<ItemsSettled, 'before' | 'metadata' | 'values' | 'list'>): AttackShift[] {
  const after = { metadata, values }
  const prof = (proficiencyOf(after.metadata) ?? 0) - (proficiencyOf(before.metadata) ?? 0)
  const mod = (s: Sheet, name: string) => {
    const [str, dex] = [modifierOf(s.values, 'str'), modifierOf(s.values, 'dex')]
    const monk = readCharacterInfo(s.metadata).classes.some(c => c.name.trim().toLowerCase() === 'monk')
    return RANGED.test(name) ? dex : FINESSE.test(name) || (monk && /unarmed|staff|spear|club|mace/i.test(name)) ? Math.max(str, dex) : str
  }
  const [spellWas] = castingNumbers(before.metadata, before.values)
  const spellNow = castingNumbers(after.metadata, after.values)[0]
  const spell = spellWas && spellNow && castingAbilities(before.metadata, before.values).length === 1 ? spellNow.hit - spellWas.hit : 0
  return actions.flatMap((a): AttackShift[] => {
    const hit = a.text.match(HIT)
    const weapon = RANGED.test(a.name) || FINESSE.test(a.name) || MELEE.test(a.name)
    if (hit && weapon && !/spell attack/i.test(a.text)) {
      const d = mod(after, a.name) - mod(before, a.name)
      const extra = (key: string) => list.filter(b => b.key === key && (!b.weapon || (!/\+\d/.test(a.name) && a.name.toLowerCase().split('/').some(n => n.trim() === base(b.weapon!))))).reduce((n, b) => n + b.n, 0)
      const shift = { name: a.name, hit: d + prof + extra('attack'), damage: d + extra('damage'), dc: 0 }
      return shift.hit || shift.damage ? [shift] : []
    }
    const casts = !weapon && (hit ? Number(hit[1]) === spellWas?.hit : /spell/i.test(`${a.name} ${a.text}`))
    return spell && casts ? [{ name: a.name, hit: spell, damage: 0, dc: spell }] : []
  })
}
/** `times` -1 takes them off again */
export function shiftAttacks(actions: StatFeature[], shifts: AttackShift[], times: 1 | -1 = 1): StatFeature[] {
  return actions.map((a) => {
    const s = shifts.find(x => x.name === a.name)
    if (!s) return a
    const text = shiftDamage(shiftHit(a.text, times * s.hit), times * s.damage)
    return { ...a, text: s.dc ? text.replace(/\bDC (\d+)/g, (_m, n: string) => `DC ${Number(n) + times * s.dc}`) : text }
  })
}
