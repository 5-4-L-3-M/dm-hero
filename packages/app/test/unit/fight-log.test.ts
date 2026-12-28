import { describe, it, expect } from 'vitest'
import { spellNames } from '../../types/action-steps'
import { actionIcon, joinLog, type Fighter, type LogLine } from '../../server/utils/fightLog'

const fighter = (name: string, number: number | null = null): Fighter => ({ name, number, image: null, side: null })
const fighters = new Map<string, Fighter>([
  ['Bram', fighter('Bram')], ['Guard', fighter('Guard')], ['Guard #2', fighter('Guard', 2)], ['Guard Captain', fighter('Guard Captain')], ['Odo, the Old', fighter('Odo, the Old')],
])
let n = 0
const line = (actor: string, text: string, kind: string, round = 1): LogLine => ({ id: `l${n++}`, round, actor, text, kind })
const short = (lines: LogLine[], amounts = true) => joinLog(lines, fighters, amounts).map(a => `${a.by.name}|${a.what}|${a.to.map(t => `${t.who.name}${t.who.number ?? ''}:${t.outcome}:${t.amount}${t.conditions.length ? `:${t.conditions}` : ''}`)}`)

describe('the fight log on stream', () => {
  it('makes one entry of an attack, its hit and its damage, newest first', () => {
    expect(short([
      line('Guard #2', 'Club → Bram', 'action'), line('Guard #2', '→ Bram: Hit', 'hit'), line('Guard #2', '→ Bram: 3 bludgeoning damage', 'damage'),
      line('Bram', 'Greataxe → Guard Captain', 'action'), line('Bram', '→ Guard Captain: Crit', 'hit'), line('Bram', '→ Guard Captain: 17 slashing damage', 'damage'),
    ])).toEqual(['Bram|Greataxe|Guard Captain:crit:17', 'Guard|Club|Bram:hit:3'])
  })

  it('adds up damage, keeps a reaction apart and shows a miss, a save and a heal', () => {
    expect(short([
      line('Bram', 'Longsword → Guard', 'action'), line('Bram', '→ Guard: Hit', 'hit'), line('Guard', 'Parry → Bram', 'action'), line('Bram', '→ Guard: 5 slashing damage', 'damage'), line('Bram', '→ Guard: 4 fire damage', 'damage'),
      line('Guard', '→ Bram: Miss', 'miss'), line('Bram', 'Cure Wounds → Odo, the Old (lvl 1)', 'spell'), line('Bram', '→ Odo, the Old: +9 HP', 'heal'),
    ])).toEqual(['Bram|Cure Wounds|Odo, the Old:heal:9', 'Guard|Parry|Bram:miss:null', 'Bram|Longsword|Guard:hit:9'])
  })

  it('keeps everyone a spell reaches in one entry, with what happened to each', () => {
    expect(short([
      line('Bram', 'Web → Guard, Guard #2, Odo, the Old (lvl 2)', 'spell'), line('Bram', '→ Guard: Dex save Passed', 'miss'), line('Bram', '→ Guard #2: Dex save Failed', 'hit'), line('Bram', '→ Guard #2: Restrained', 'condition'),
    ])).toEqual(['Bram|Web|Guard:saved:null,Guard2:hit:null:Restrained,Odo, the Old:none:null'])
  })

  it('counts a player shown by first name as one person', () => {
    const party = new Map([['Bram Oakhand', fighter('Bram')], ['Guard', fighter('Guard')]])
    const log = joinLog([line('Guard', 'Club → Bram Oakhand', 'action'), line('Guard', '→ Bram Oakhand: Hit', 'hit'), line('Guard', '→ Bram Oakhand: 3 bludgeoning damage', 'damage')], party)
    expect(log[0]!.to.map(t => [t.who.name, t.outcome, t.amount])).toEqual([['Bram', 'hit', 3]])
  })

  it('leaves the numbers out when they are switched off', () => {
    expect(short([line('Guard', 'Club → Bram', 'action'), line('Guard', '→ Bram: 3 bludgeoning damage', 'damage')], false)).toEqual(['Guard|Club|Bram:hit:null'])
  })

  it('has a drawing for weapons and spells, and one for the rest', () => {
    expect(['Greataxe', 'Sacred Flame', 'Fire Bolt', 'Something New'].map(w => actionIcon(w, false, () => true))).toEqual(['battle-axe', 'sunbeams', 'flame', 'something-new'])
    expect(actionIcon('Something New', true, x => x !== 'something-new')).toBe('sparkles')
  })

  it('reads spell names without the dash that starts the next line', () => {
    expect(spellNames('light, sacred flame, thaumaturgy - ')).toEqual(['light', 'sacred flame', 'thaumaturgy'])
    expect(spellNames('- hold person, blindness-deafness')).toEqual(['hold person', 'blindness-deafness'])
  })
})
