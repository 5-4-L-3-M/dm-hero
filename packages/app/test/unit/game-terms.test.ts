import { describe, expect, it } from 'vitest'
import { buildNameIndex, decorate, splitTerms } from '../../app/utils/gameTerms'
import { parseFormattedText } from '../../app/utils/formattedText'
import { cardFromDescription, DEFAULT_CARD_SLOTS } from '../../types/cards'

const terms = (s: string) => splitTerms(s).filter(t => t.term).map(t => `${t.term!.kind}:${t.text}`)

describe('splitTerms', () => {
  it('finds rolls, checks, conditions and money', () => {
    expect(terms('Takes 2d6 fire damage, DC 15 Wisdom save or poisoned. Worth 38 gp.')).toEqual(['dice:2d6 fire damage', 'check:DC 15 Wisdom save', 'condition:poisoned', 'money:38 gp'])
    expect(terms('STR 15 DEX 16 (+3), 1d6+3')).toEqual(['check:STR 15', 'check:DEX 16 (+3)', 'dice:1d6+3'])
  })

  it('leaves ordinary words alone', () => {
    expect(terms('He is prone to lying and was charmed by the con. Wisdom comes late.')).toEqual([])
  })

  it('keeps the text whole', () => {
    const s = 'Hit: 1d8 + 3 slashing, then 1d4.'
    expect(splitTerms(s).map(t => t.text).join('')).toBe(s)
  })
})

describe('names in text', () => {
  const names = buildNameIndex([
    { id: 1, name: 'Henry Kidd', type: 'Player' },
    { id: 2, name: 'Ao', type: 'NPC' },
    { id: 3, name: 'The Spire', type: 'Location' },
    { id: 4, name: 'Will', type: 'NPC' },
    { id: 5, name: 'Twin', type: 'NPC' },
    { id: 6, name: 'Twin', type: 'Item' },
  ])
  const links = (s: string, seen = new Set<number>()) => decorate([{ text: s }], names, seen).filter(p => p.link).map(p => `${p.text}:${p.link!.id}`)

  it('links each entry once, champions by first name too', () => {
    expect(links('Henry saw Ao at The Spire. Henry Kidd left. Aorta.')).toEqual(['Henry:1', 'Ao:2', 'The Spire:3'])
  })

  it('skips the page\'s own entry, everyday words and shared names', () => {
    expect(links('Will Ao find Twin?', new Set([2]))).toEqual([])
  })
})

describe('headings', () => {
  it('a line of ability scores is not one', () => {
    expect(parseFormattedText('STR 15 DEX 16 CON 14')[0]!.kind).toBe('paragraph')
  })

  it('"Appearance:" on its own line stays in the text', () => {
    expect(cardFromDescription('Appearance:\nBraids.', DEFAULT_CARD_SLOTS)).toEqual({ lines: {}, rest: 'Appearance:\nBraids.' })
  })
})
