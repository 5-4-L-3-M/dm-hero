// The bonuses on a champion's sheet, worked out from the ability score and the proficiency bonus,
// so a level up moves every save and skill they're trained in without typing any of them again.

import { readCharacterInfo, totalLevel } from './player'
import { ABILITIES, DEFAULT_CHECKS, type Ability } from './checks'

export type Training = 'none' | 'trained' | 'expert'
export interface SheetBonus { value: number, training: Training }

const plus = (n: number) => (n >= 0 ? `+${n}` : String(n))
const readNumber = (v: unknown): number | null => {
  const n = Number.parseInt(String(v ?? '').replace(/[^\d-]/g, ''))
  return Number.isNaN(n) ? null : n
}
const byLevel = (metadata: Record<string, unknown> | null | undefined): number | null => {
  const level = totalLevel(readCharacterInfo(metadata))
  return level ? 2 + Math.floor((level - 1) / 4) : null
}
/** A number the DM wrote wins; without one it comes from the level */
export const proficiencyOf = (metadata: Record<string, unknown> | null | undefined): number | null => readNumber(metadata?.proficiency) ?? byLevel(metadata)

export const skillKey = (name: string) => name.replaceAll('_', '-')
export const abilityOf = (name: string): Ability | null =>
  name.startsWith('save_')
    ? ABILITIES.find(a => name === `save_${a}`) ?? null
    : DEFAULT_CHECKS.find(c => c.key === skillKey(name))?.ability ?? null

const numberIn = (v: unknown): number | null => {
  const n = v && typeof v === 'object' && 'value' in v ? (v as { value: unknown }).value : v
  return n === null || n === undefined || n === '' || Number.isNaN(Number(n)) ? null : Number(n)
}
/** The modifier always follows from the score */
export function modifierOf(values: Record<string, unknown>, ability: Ability): number {
  const score = numberIn(values[ability])
  if (score) return Math.floor((score - 10) / 2)
  const v = values[ability]
  return v && typeof v === 'object' ? Number((v as { modifier?: unknown }).modifier) || 0 : 0
}

/** Every save and skill on the sheet, and how trained they are in it */
export function sheetBonuses(values: Record<string, unknown>, proficiency: number | null): Record<string, SheetBonus> {
  return Object.fromEntries(Object.keys(values).flatMap((name): [string, SheetBonus][] => {
    const ability = abilityOf(name)
    const n = numberIn(values[name])
    if (!ability || n === null) return []
    const mod = modifierOf(values, ability)
    // A skill left at 0 on a sheet was never filled in
    if (n === 0 && !name.startsWith('save_')) return [[name, { value: mod, training: 'none' }]]
    return [[name, { value: n, training: trainingIn(n - mod, proficiency) }]]
  }))
}
/** An item or boon on top (+1) doesn't change how trained they are */
const trainingIn = (extra: number, proficiency: number | null): Training =>
  proficiency && extra >= proficiency * 2 ? 'expert' : extra >= (proficiency ?? 1) ? 'trained' : 'none'

export interface Sheet { metadata: Record<string, unknown>, values: Record<string, unknown> }
/**
 * After a level up or a new ability score, everything built on it moves along:
 * proficiency, saves, skills, initiative and passive Perception. What was changed
 * by hand in the same go is kept, and so is any extra a number had on top.
 */
export function followSheet(before: Sheet, after: Sheet): Sheet {
  const metadata = { ...after.metadata }
  const values = { ...after.values }
  const untouched = (key: string) => readNumber(before.metadata[key]) === readNumber(after.metadata[key])

  const oldLevel = byLevel(before.metadata)
  const newLevel = byLevel(after.metadata)
  if (untouched('proficiency') && newLevel && readNumber(before.metadata.proficiency) === oldLevel && oldLevel !== null) metadata.proficiency = plus(newLevel)
  const p0 = proficiencyOf(before.metadata)
  const p1 = proficiencyOf(metadata)

  for (const a of ABILITIES) {
    const v = values[a]
    if (v && typeof v === 'object' && numberIn(v) !== numberIn(before.values[a])) values[a] = { ...v, modifier: modifierOf(values, a) }
  }
  for (const [name, bonus] of Object.entries(sheetBonuses(before.values, p0))) {
    if (numberIn(values[name]) !== numberIn(before.values[name]) || (numberIn(values[name]) === 0 && !name.startsWith('save_'))) continue
    const ability = abilityOf(name)!
    const times = { none: 0, trained: 1, expert: 2 }[bonus.training]
    values[name] = bonus.value + modifierOf(values, ability) - modifierOf(before.values, ability) + times * ((p1 ?? 0) - (p0 ?? 0))
  }

  // Dexterity, plus the proficiency bonus for those who add it (Alert)
  const quicker = (was: number) => {
    const trained = trainingIn(was - modifierOf(before.values, 'dex'), p0) === 'none' ? 0 : 1
    return was + modifierOf(values, 'dex') - modifierOf(before.values, 'dex') + trained * ((p1 ?? 0) - (p0 ?? 0))
  }
  const written = readNumber(before.metadata.initiative)
  if (written !== null && untouched('initiative') && numberIn(before.values.dex)) metadata.initiative = plus(quicker(written))
  const onSheet = numberIn(before.values.initiative)
  if (onSheet !== null && numberIn(values.initiative) === onSheet) values.initiative = quicker(onSheet)

  const seen = readNumber(before.metadata.passive_perception)
  if (seen !== null && untouched('passive_perception') && Object.keys(before.values).length) {
    const passive = (s: Record<string, unknown>, p: number | null) => passiveOf(s, sheetBonuses(s, p), 'perception')
    metadata.passive_perception = seen + passive(values, p1) - passive(before.values, p0)
  }
  return { metadata, values }
}

/** 10 + the skill, or 10 + Wisdom / Intelligence when the sheet has no such skill */
export function passiveOf(values: Record<string, unknown>, bonuses: Record<string, SheetBonus>, skill: 'perception' | 'insight' | 'investigation'): number {
  return 10 + (bonuses[skill]?.value ?? modifierOf(values, skill === 'investigation' ? 'int' : 'wis'))
}

const CASTERS: Record<string, Ability> = { druid: 'wis', cleric: 'wis', ranger: 'wis', wizard: 'int', artificer: 'int', bard: 'cha', sorcerer: 'cha', warlock: 'cha', paladin: 'cha' }
/** What they cast with: picked on the sheet, else what the official classes use */
export function castingAbilities(metadata: Record<string, unknown> | null | undefined, values: Record<string, unknown> = {}): Ability[] {
  if (Array.isArray(values._casting)) return ABILITIES.filter(a => (values._casting as unknown[]).includes(a))
  return [...new Set(readCharacterInfo(metadata).classes.map(c => CASTERS[c.name.trim().toLowerCase()]).filter((a): a is Ability => !!a))]
}
/** To hit and save DC, with whatever an item adds (`_spell_bonus`) */
export function castingNumbers(metadata: Record<string, unknown> | null | undefined, values: Record<string, unknown>): { ability: Ability, hit: number, dc: number }[] {
  const p = proficiencyOf(metadata)
  if (!p) return []
  return castingAbilities(metadata, values).filter(a => numberIn(values[a])).map((ability) => {
    const hit = p + modifierOf(values, ability) + (Number(values._spell_bonus) || 0)
    return { ability, hit, dc: 8 + hit }
  })
}

/**
 * A written character sheet with today's numbers in it: the level, the "At a
 * glance" table, and the spell attack and DC. The text itself stays as written.
 */
export function liveSheetText(text: string, { metadata, values }: Sheet): string {
  const info = readCharacterInfo(metadata)
  const level = totalLevel(info)
  const p = proficiencyOf(metadata)
  const cells: Record<string, string> = {
    'hp': info.hp ? String(info.hp) : '',
    'speed': info.speed,
    'initiative': info.initiative,
    'proficiency': p ? plus(p) : '',
    'passive perception': info.passive_perception ? String(info.passive_perception) : '',
    'ac': info.ac ? String(info.ac) : '',
  }
  for (const a of ABILITIES) if (numberIn(values[a])) cells[a] = `**${numberIn(values[a])}** (${plus(modifierOf(values, a))})`
  const lines = text.split('\n')
  const split = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
  lines.forEach((line, i) => {
    if (!line.trim().startsWith('|') || !/^\s*\|[\s:|-]+\|?\s*$/.test(lines[i + 1] ?? '') || !lines[i + 2]?.trim().startsWith('|')) return
    const heads = split(line).map(h => h.toLowerCase())
    // Only the two tables made of nothing but these numbers
    if (heads.length < 3 || !heads.every(h => h in cells || ABILITIES.includes(h as Ability))) return
    lines[i + 2] = `| ${split(lines[i + 2]!).map((c, n) => {
      const now = cells[heads[n]!]
      if (!now) return c
      // "12 (15 with Mage Armor)": the note behind the number stays
      return ABILITIES.includes(heads[n] as Ability) ? now : c.replace(/^[+-]?\d+(?:\s*ft)?/, now)
    }).join(' | ')} |`
  })
  // The subtitle under the name
  const top = lines.findIndex(l => /\bLevel \d+\b/.test(l))
  const written = top >= 0 && top < 6 ? Number(lines[top]!.match(/\bLevel (\d+)\b/)![1]) : null
  if (written && level) {
    lines[top] = lines[top]!.replace(/\bLevel \d+\b/, `Level ${level}`)
    for (const c of info.classes) {
      const at = lines[top]!.indexOf(`${c.name} (Lvl. `)
      if (c.level && at >= 0) lines[top] = lines[top]!.slice(0, at) + lines[top]!.slice(at).replace(/\(Lvl\. \d+\)/, `(Lvl. ${c.level})`)
    }
  }
  const spell = castingNumbers(metadata, values)
  if (spell.length !== 1) return lines.join('\n')
  return lines.join('\n')
    .replace(/(Spell attack:? )[+-]\d+/gi, `$1${plus(spell[0]!.hit)}`)
    .replace(/(Save DC:? )\d+/gi, `$1${spell[0]!.dc}`)
}
