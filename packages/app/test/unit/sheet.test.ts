import { describe, expect, it } from 'vitest'
import { castingNumbers, followSheet, liveSheetText, proficiencyOf, sheetBonuses } from '../../types/sheet'

const score = (value: number) => ({ value, modifier: Math.floor((value - 10) / 2) })
const sheet = (level: number, extra: Record<string, unknown> = {}) => ({
  metadata: { classes: [{ name: 'Druid', level }], proficiency: level < 5 ? '+2' : '+3', initiative: '+1', passive_perception: 17 } as Record<string, unknown>,
  values: { str: score(11), dex: score(12), con: score(16), int: score(10), wis: score(20), cha: score(10), save_wis: 7, perception: 7, stealth: 1, insight: 9, medicine: 8, nature: 0, initiative: 1, ...extra } as Record<string, unknown>,
})

describe('character sheet math', () => {
  it('takes proficiency from the level unless the DM wrote one', () => {
    expect(proficiencyOf({ classes: [{ name: 'Monk', level: 4 }, { name: 'Rogue', level: 1 }] })).toBe(3)
    expect(proficiencyOf({ classes: [{ name: 'Monk', level: 5 }], proficiency: '+4' })).toBe(4)
    expect(proficiencyOf({})).toBeNull()
  })

  it('a level up moves trained saves and skills, expertise twice, and keeps an item bonus', () => {
    const before = sheet(4)
    const { metadata, values } = followSheet(before, { ...before, metadata: { ...before.metadata, classes: [{ name: 'Druid', level: 5 }] } })
    expect(metadata.proficiency).toBe('+3')
    expect(values).toMatchObject({ save_wis: 8, perception: 8, insight: 11, medicine: 9, stealth: 1 })
    expect(metadata.passive_perception).toBe(18)
    expect(metadata.initiative).toBe('+1')
  })

  it('a new ability score moves everything under it, and Alert follows the proficiency bonus', () => {
    const before = sheet(5, { initiative: 4 })
    before.metadata.initiative = '+4'
    const dex = followSheet(before, { ...before, values: { ...before.values, dex: { value: 14, modifier: 1 } } })
    expect(dex.values).toMatchObject({ dex: { value: 14, modifier: 2 }, stealth: 2, initiative: 5 })
    expect(dex.metadata.initiative).toBe('+5')
    const nine = followSheet(before, { ...before, metadata: { ...before.metadata, classes: [{ name: 'Druid', level: 9 }] } })
    expect(nine.metadata.initiative).toBe('+5')
  })

  it('what was typed by hand in the same save wins', () => {
    const before = sheet(4)
    const after = followSheet(before, { metadata: { ...before.metadata, classes: [{ name: 'Druid', level: 5 }], passive_perception: 20 }, values: { ...before.values, perception: 12 } })
    expect(after.values.perception).toBe(12)
    expect(after.metadata.passive_perception).toBe(20)
    expect(followSheet(before, before)).toEqual(before)
  })

  it('knows trained from expertise, and a blank skill falls back to the ability', () => {
    const b = sheetBonuses(sheet(4).values, 2)
    expect(b.perception).toEqual({ value: 7, training: 'trained' })
    expect(b.insight!.training).toBe('expert')
    expect(b.nature).toEqual({ value: 0, training: 'none' })
  })

  it('spell numbers come from the class, or from the ability picked on the sheet', () => {
    const { metadata, values } = sheet(5)
    expect(castingNumbers(metadata, values)).toEqual([{ ability: 'wis', hit: 8, dc: 16 }])
    expect(castingNumbers({ classes: [{ name: 'Homebrew', level: 5 }] }, { ...values, _casting: ['int'], _spell_bonus: 1 })).toEqual([{ ability: 'int', hit: 4, dc: 12 }])
  })

  it('a written sheet is read with the numbers of today', () => {
    const text = ['# Fern', '', '*Elf · Druid (Lvl. 4) · Level 4*', '', '| AC | HP | Proficiency |', '|:-:|:-:|:-:|', '| 12 (15 with Mage Armor) | 30 | +2 |', '', '**Spell attack +7 · Save DC 15**', '', '| Level | Spell |', '| - | - |', '| 1 | Bless |'].join('\n')
    const { metadata, values } = sheet(5)
    const now = liveSheetText(text, { metadata: { ...metadata, hp: 44, ac: 13 }, values })
    expect(now).toContain('Druid (Lvl. 5) · Level 5*')
    expect(now).toContain('| 13 (15 with Mage Armor) | 44 | +3 |')
    expect(now).toContain('Spell attack +8 · Save DC 16')
    expect(now).toContain('| 1 | Bless |')
  })
})
