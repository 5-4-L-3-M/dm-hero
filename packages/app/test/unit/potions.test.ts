import { describe, expect, it } from 'vitest'
import type { InventoryEntry } from '../../types/inventory'
import { HEALING_POTIONS, potionKey, potionsInBag } from '../../types/potions'
import { rollDice } from '../../types/ship'

describe('healing potions', () => {
  it('tells the four kinds apart by name', () => {
    expect(potionKey('Potion of Healing')).toBe('healing')
    expect(potionKey('Potion of Greater Healing (unlicensed)')).toBe('greater')
    expect(potionKey('Superior Healing Potion')).toBe('superior')
    expect(potionKey('Potion of Supreme Healing')).toBe('supreme')
    for (const n of ['Potion of Climbing', 'Potion of Heroism', 'Healing Word scroll']) expect(potionKey(n)).toBeNull()
  })

  it('leaves out stolen ones', () => {
    const item = (name: string, missing: 'stolen' | null) => ({ name, missing }) as InventoryEntry
    expect(potionsInBag([item('Potion of Healing', null), item('Potion of Healing', 'stolen'), item('Rope', null)], 'healing')).toHaveLength(1)
  })

  it('rolls the bonus too', () => {
    expect(HEALING_POTIONS.map(p => rollDice(p.dice, () => 0).total)).toEqual([4, 8, 16, 30])
    expect(HEALING_POTIONS.map(p => rollDice(p.dice, () => 0.999).total)).toEqual([10, 20, 40, 60])
  })
})
