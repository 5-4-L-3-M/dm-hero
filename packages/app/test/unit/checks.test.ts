import { describe, expect, it } from 'vitest'
import { DEFAULT_CHECKS, checkScore } from '../../types/checks'

const best = (q: string) => {
  const s = DEFAULT_CHECKS.map(c => ({ key: c.key, n: checkScore(q, c) }))
  const top = Math.max(...s.map(x => x.n))
  return top ? s.filter(x => x.n === top).map(x => x.key) : []
}

describe('which check is it?', () => {
  it('takes what a player is doing', () => {
    expect(best('climb')).toContain('athletics')
    expect(best('climbing the wall')).toEqual(['athletics'])
    expect(best('sneak past the guard')).toEqual(['stealth'])
    expect(best('I want to pick the lock')).toEqual(['tools'])
    expect(best('is he lying')).toEqual(['insight'])
  })

  it('takes a name, also half typed', () => {
    expect(best('perc')).toEqual(['perception'])
    expect(best('')).toEqual([])
    expect(best('xyzzy')).toEqual([])
  })
})
