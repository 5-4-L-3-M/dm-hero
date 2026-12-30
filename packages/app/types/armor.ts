// What someone's armor makes of their AC (D&D 5e). Reads the item's own number first, then
// its text ("Armor Class: 14 + Dex modifier (max 2)."), then its name.

import { itemKind } from './item-kinds'
import { readCharacterInfo } from './player'
import { modifierOf } from './sheet'

export interface ArmorItem { item_id: number, name: string, item_type: string | null, description: string | null, armor_class: number | null, equipped: boolean, missing?: unknown }
/** body = replaces the bare 10, with at most `dex` of Dexterity (null = all of it); extra = goes on top */
export type ArmorPart = { kind: 'body', ac: number, dex: number | null } | { kind: 'shield' | 'extra', ac: number }

// Most specific first: "Studded Leather" is also "Leather"
const KNOWN: Array<[RegExp, number, number | null]> = [
  [/studded/i, 12, null], [/padded|leather/i, 11, null],
  [/chain shirt/i, 13, 2], [/breastplate/i, 14, 2], [/half[- ]?plate/i, 15, 2], [/scale/i, 14, 2], [/\bhide\b/i, 12, 2],
  [/ring ?mail/i, 14, 0], [/chain ?mail/i, 16, 0], [/splint/i, 17, 0], [/\bplate\b/i, 18, 0],
]
const PIECE = /gauntlet|bracer|helm|boots|gloves/i

/** What this item does for AC when it's worn; null = nothing */
export function armorPart(item: Pick<ArmorItem, 'name' | 'item_type' | 'description' | 'armor_class'>): ArmorPart | null {
  const text = (item.description ?? '').replace(/[*_]/g, '')
  const own = item.armor_class
  const armor = itemKind(item.item_type, item.name) === 'armor'
  const magic = Number(item.name.match(/(?:^|[\s(])\+([1-3])\b/)?.[1]) || 0

  if (armor && !PIECE.test(item.name)) {
    if (item.item_type === 'shield' || /shield/i.test(item.name) || /^\s*shield\b/i.test(text)) return { kind: 'shield', ac: own ?? 2 + magic }
    const written = text.match(/armor class:?\s*(\d+)([^.;\n]*)/i)
    const known = KNOWN.find(([name]) => name.test(item.name))
    const dex = written ? (/dex/i.test(written[2]!) ? Number(written[2]!.match(/max\D*(\d)/i)?.[1]) || null : 0) : known ? known[2] : null
    if (own !== null && own >= 10) return { kind: 'body', ac: own, dex }
    if (own === null && written) return { kind: 'body', ac: Number(written[1]) + magic, dex }
    if (own === null && known) return { kind: 'body', ac: known[1] + magic, dex }
  }
  if (own !== null) return own ? { kind: 'extra', ac: own } : null
  // "+1 bonus to AC and saving throws while you wear it", but nothing that only counts sometimes
  const always = text.split(/[.\n]/).find(s => /\+[1-3] (?:bonus )?to (?:your )?(?:AC|armor class)\b/i.test(s) && !/until|reaction|against|bonus action|next turn/i.test(s))
  return always ? { kind: 'extra', ac: Number(always.match(/\+([1-3])/)![1]) } : null
}

export interface WornArmor { ac: number, items: string }
/** The AC their Dexterity and what they're wearing add up to, before anything else they have */
export function wornArmor(metadata: Record<string, unknown> | null | undefined, values: Record<string, unknown>, bag: ArmorItem[]): WornArmor {
  const worn = bag.filter(i => i.equipped && !i.missing).flatMap((i) => {
    const part = armorPart(i)
    return part ? [{ id: i.item_id, part }] : []
  })
  const parts = worn.map(w => w.part)
  const dex = modifierOf(values, 'dex')
  const best = (kind: ArmorPart['kind']) => Math.max(0, ...parts.filter(p => p.kind === kind).map(p => p.ac))
  const shield = best('shield')
  const body = parts.flatMap(p => (p.kind === 'body' ? [p.ac + (p.dex === null ? dex : Math.min(p.dex, dex))] : []))

  // Bare skin: monks and barbarians have their own way (a shield costs a monk theirs)
  const is = (name: string) => readCharacterInfo(metadata).classes.some(c => c.name.trim().toLowerCase() === name)
  const bare = [10 + dex]
  if (is('barbarian')) bare.push(10 + dex + modifierOf(values, 'con'))
  if (is('monk') && !shield) bare.push(10 + dex + modifierOf(values, 'wis'))

  return {
    ac: Math.max(...(body.length ? body : bare)) + shield + parts.reduce((n, p) => n + (p.kind === 'extra' ? p.ac : 0), 0),
    items: worn.map(w => `${w.id}:${w.part.kind}${w.part.ac}`).sort().join(','),
  }
}

/**
 * The AC after something changed. Only the difference is added, so whatever else is in the
 * number stays; the first look only remembers. `was` is what the armor came to last time.
 */
export function followArmor(ac: number | null, was: WornArmor | null, now: WornArmor): number | null {
  if (!was) return ac
  // A new Dexterity, with the new AC already typed in by hand
  if (was.items === now.items && ac === now.ac) return ac
  if (ac === null) return was.items === now.items ? null : now.ac
  return ac + now.ac - was.ac
}
