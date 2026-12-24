import { describe, expect, it } from 'vitest'
import { dangerOf, partyBudget, xpOf } from '../../types/encounter-budget'
import { sideOf } from '../../types/encounter'
import { closeLocationIds } from '../../types/story'
import { firstName } from '../../types/names'
import { readCell, rowHeight } from '../../types/rollTable'
import { parseScreen } from '../../app/utils/dmScreen'
import { buildRuleNames } from '../../app/utils/rules'

describe('how hard a fight is', () => {
  it('adds up the party, and counts an unknown level as the lowest', () => {
    expect(partyBudget([5, 5])).toEqual([1000, 1500, 2200])
    expect(partyBudget([5, 1, null])).toEqual([600, 900, 1300])
    expect(partyBudget([null])).toBeNull()
  })
  it('names the danger', () => {
    const party = partyBudget([5, 5])
    expect([400, 900, 1200, 2000, 3000].map(xp => dangerOf(xp, party))).toEqual(['easy', 'low', 'moderate', 'high', 'brutal'])
    expect(dangerOf(0, party)).toBeNull()
  })
  it('reads XP as written, else from the CR', () => {
    expect(xpOf({ xp: 7, cr: 5 })).toBe(7)
    expect(xpOf({ cr: '1/4' })).toBe(50)
    expect(xpOf({ cr: null })).toBeNull()
  })
  it('takes a side from the mark, then the note, then who it is', () => {
    expect(sideOf({ side: 'enemy', entity_type: 'Player' })).toBe('enemy')
    expect(sideOf({ notes: 'Civilian, hides', entity_type: 'Monster' })).toBe('neutral')
    expect(sideOf({ entity_type: 'Monster' })).toBe('enemy')
    expect(sideOf({ entity_type: 'NPC' })).toBeNull()
  })
})

describe('close to the party', () => {
  // world > region > land > town > inn > cellar, and a shop next to the inn
  const places = [[1, null], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5], [7, 4], [8, 1]].map(([id, parent_id]) => ({ id: id!, parent_id: parent_id! }))
  it('is the same town, not the same world', () => {
    expect([...closeLocationIds(5, places)].sort()).toEqual([4, 5, 6, 7])
    expect([...closeLocationIds(8, places)]).toEqual([8])
    expect(closeLocationIds(null, places).size).toBe(0)
  })
})

describe('short names', () => {
  it('keeps a title with the name', () => {
    expect(['Ada Brine', 'Captain Brine Low', 'The Hush'].map(firstName)).toEqual(['Ada', 'Captain Brine', 'The Hush'])
  })
})

describe('roll table rows', () => {
  it('knows a verdict from a sentence', () => {
    expect(readCell('True. The well is dry.')).toEqual({ aloud: false, truth: 'true', text: 'The well is dry.' })
    expect(readCell('True love waits').truth).toBeNull()
    expect(readCell('"Who goes there?"').aloud).toBe(true)
  })
  it('places a row between the lowest and the highest', () => {
    const rows = [{ min: 1, max: 1, result: 'a' }, { min: 2, max: 4, result: 'b' }, { min: 5, max: 5, result: 'c' }]
    expect(rows.map(r => rowHeight(rows, r))).toEqual([0, 0.5, 1])
  })
})

describe('the DM Screen', () => {
  it('sorts what is written and loses no word', () => {
    const [cover, prices] = parseScreen('# Cover\n**Half:** +2 AC\n1. Roll\n2. Move\n# Prices\n| Thing | Cost |\n|---|---|\n| Ale | 4 cp |')
    expect(cover!.blocks.map(b => b.kind)).toEqual(['tiles', 'lines'])
    expect(cover!.blocks[0]).toMatchObject({ items: [{ label: 'Half', text: '+2 AC' }] })
    expect(prices!.blocks).toEqual([{ kind: 'table', head: ['Thing', 'Cost'], rows: [['Ale', '4 cp']] }])
  })
})

describe('spells and features in text', () => {
  it('finds long names anywhere and one-word names only after "cast"', () => {
    const { match } = buildRuleNames({ champions: [], notes: [], official: [['Misty Step', 'spell'], ['Shield', 'spell'], ['Second Wind', 'feature']] } as never)
    expect('Misty Step, then a Shield; they cast Shield on a Second Wind'.match(match!)).toEqual(['Misty Step', 'Shield'])
  })
})
