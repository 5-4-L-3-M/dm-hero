import { describe, expect, it } from 'vitest'
import { byName, finds } from '../../types/sorting'

describe('A to Z', () => {
  it('files a name under the word after "The"', () => {
    expect(['The Tidemother', 'Moss', 'The Hollow King', 'Ánh', 'Zed', 'Theron'].sort(byName)).toEqual(['Ánh', 'The Hollow King', 'Moss', 'Theron', 'The Tidemother', 'Zed'])
  })
  it('keeps a name that is only "The", and counts numbers as numbers', () => {
    expect(['Ward 10', 'The', 'Ward 2'].sort(byName)).toEqual(['The', 'Ward 2', 'Ward 10'])
  })
})

describe('search', () => {
  it('ignores accents, capitals and word order', () => {
    expect(finds('Selwýn, god of tides', 'selwyn')).toBe(true)
    expect(finds('Selwyn, god of tides', 'TIDES selw')).toBe(true)
    expect(finds('Selwyn', 'storm')).toBe(false)
  })
  it('finds everything when nothing is typed', () => {
    expect(finds('Selwyn', '  ')).toBe(true)
    expect(finds('Selwyn', null)).toBe(true)
  })
})
