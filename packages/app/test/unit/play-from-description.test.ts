import { describe, expect, it } from 'vitest'
import { playFromDescription } from '../../types/cards'

describe('how to play someone, from their page', () => {
  it('takes the second paragraph and its bullets', () => {
    expect(playFromDescription('Ada runs the mill.\n\nFlour on her sleeves. Never sits down.\n- **Wants** to beat the baker.\n- **Secret:** can\'t swim.\n\nBorn up north.')).toBe('Flour on her sleeves. Never sits down.\n- **Wants** to beat the baker.\n- **Secret:** can\'t swim.')
    expect(playFromDescription('Ada runs the mill.\n\nFlour on her sleeves.\n\n- **Wants** peace.')).toBe('Flour on her sleeves.\n- **Wants** peace.')
    expect(playFromDescription('Ada runs the mill.\n\nFlour on her sleeves.\n\nBorn up north.')).toBe('Flour on her sleeves.')
  })

  it('leaves everything else alone', () => {
    expect(playFromDescription('Ada runs the mill.')).toBe('')
    expect(playFromDescription(null)).toBe('')
    expect(playFromDescription('Ada.\n\nHISTORY\nBorn up north.')).toBe('')
    expect(playFromDescription('Ada.\n\nGold: 12 gp')).toBe('')
    expect(playFromDescription(`Ada.\n\n${'Long ago she left. '.repeat(30)}`)).toBe('')
  })
})
