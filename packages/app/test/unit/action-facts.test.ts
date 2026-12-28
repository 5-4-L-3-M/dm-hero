import { describe, it, expect } from 'vitest'
import rules from '../../server/assets/srd-rules.json'
import type { OfficialRule } from '../../types/abilities'
import { planFromSpell, spellSections } from '../../types/action-steps'
import { tidyAttack } from '../../types/statblock'

const steps = (name: string, level?: number) => planFromSpell((rules as OfficialRule[]).find(r => r.kind === 'spell' && r.name === name)!, level).steps

describe('what a monster can do, in short', () => {
  it('reads official spells without asking anyone', () => {
    expect(steps('Sacred Flame')).toEqual([{ kind: 'save', ability: 'Dex', dc: 0, half: false }, { kind: 'damage', dice: '1d8', type: 'radiant' }])
    expect(steps('Sacred Flame', 11)[1]).toMatchObject({ dice: '3d8' })
    expect(steps('Fire Bolt')).toEqual([{ kind: 'attack', bonus: 0 }, { kind: 'damage', dice: '1d10', type: 'fire' }])
    expect(steps('Fireball')).toEqual([{ kind: 'save', ability: 'Dex', dc: 0, half: true }, { kind: 'damage', dice: '8d6', type: 'fire' }])
    expect(steps('Cure Wounds')).toEqual([{ kind: 'heal', dice: '2d8+mod' }])
    expect(steps('Hold Person')).toEqual([{ kind: 'save', ability: 'Wis', dc: 0, half: false }, { kind: 'condition', condition: 'Paralyzed' }])
    expect(steps('Bless').map(s => s.kind)).toEqual(['note'])
  })

  it('knows the cost, level and concentration of a spell', () => {
    const plan = planFromSpell((rules as OfficialRule[]).find(r => r.name === 'Sanctuary')!)
    expect(plan).toMatchObject({ cost: 'bonus', level: 1, concentration: false })
  })

  it('takes a spell list apart', () => {
    const list = spellSections('The seer is a caster (spell save DC 12). It has these prepared:\n\n- Cantrips (at will): light, thaumaturgy\n- 1st level (3 slots): bless, cure wounds')
    expect(list.intro).toMatch(/prepared:$/)
    expect(list.sections).toEqual([
      { label: 'Cantrips (at will)', level: 0, perDay: null, names: ['light', 'thaumaturgy'] },
      { label: '1st level (3 slots)', level: 1, perDay: null, names: ['bless', 'cure wounds'] },
    ])
    const innate = spellSections('Wisdom (DC 15). At will: sacred flame (2d8), command. 3/day each: hold person. It needs no components.')
    expect(innate.sections.map(s => [s.perDay, s.names])).toEqual([[null, ['sacred flame', 'command']], [3, ['hold person']]])
    expect(innate.after).toBe('It needs no components.')
    expect(spellSections('Keen Smell. Nothing to cast.').sections).toEqual([])
  })

  it('takes an attack apart and keeps what else it does', () => {
    expect(tidyAttack('Melee Weapon Attack: +2 to hit, reach 5 ft., one target. Hit: 2 (1d4) bludgeoning damage.')).toEqual({ ranged: 'melee', reach: 'reach 5 ft', target: '', rest: '' })
    expect(tidyAttack('Melee or Ranged Weapon Attack: +6 to hit, reach 5 ft. or range 30/120 ft., one target. Hit: 11 (2d6 + 4) piercing damage.')).toEqual({ ranged: 'both', reach: 'reach 5 ft or range 30/120 ft', target: '', rest: '' })
    expect(tidyAttack('Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage. If the target is a creature, it must succeed on a DC 11 Strength saving throw or be knocked prone.')?.rest).toMatch(/^If the target .* prone\.$/)
    expect(tidyAttack('The wolf howls.')).toBeNull()
  })
})
