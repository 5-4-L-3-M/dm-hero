import type { InventoryEntry } from './inventory'

/** Healing potions, 2024 rules (the 2014 numbers are the same) */
export const HEALING_POTIONS = [
  { key: 'healing', dice: '2d4+2' },
  { key: 'greater', dice: '4d4+4' },
  { key: 'superior', dice: '8d4+8' },
  { key: 'supreme', dice: '10d4+20' },
] as const
export type PotionKey = typeof HEALING_POTIONS[number]['key']

/** "Potion of Greater Healing (unlicensed)" → greater; null = not a healing potion */
export function potionKey(name: string): PotionKey | null {
  const n = name.toLowerCase()
  if (!/\bhealing\b|heiltrank|trank der heilung/.test(n) || !/potion|trank/.test(n)) return null
  if (/supreme|höchst/.test(n)) return 'supreme'
  if (/superior|überragend/.test(n)) return 'superior'
  if (/greater|groß/.test(n)) return 'greater'
  return 'healing'
}

/** The potions of one kind they have on them (not lost or stolen) */
export function potionsInBag(items: InventoryEntry[], key: PotionKey): InventoryEntry[] {
  return items.filter(i => !i.missing && potionKey(i.name) === key)
}
