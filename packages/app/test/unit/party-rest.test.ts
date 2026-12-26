import { describe, expect, it } from 'vitest'
import { beforeRest, longRestPatch, sameAsRest, shortRestPatch } from '../../types/party-rest'

const pc = () => ({
  max_hp: 38 as number | null,
  current_hp: 20 as number | null,
  temp_hp: 5,
  resources: { slots: { 1: { max: 4, used: 3 } }, uses: { 'Wild Shape': { max: 2, used: 2 }, 'Luck': { max: 3, used: 0 } } },
})
const rested = () => ({ ...pc(), current_hp: 38, temp_hp: 0, resources: { slots: { 1: { max: 4, used: 0 } }, uses: { 'Wild Shape': { max: 2, used: 0 }, 'Luck': { max: 3, used: 0 } } } })

describe('a long rest', () => {
  it('fills HP, clears temp HP and brings back every slot and use', () => {
    expect(longRestPatch(pc())).toEqual({ current_hp: 38, temp_hp: 0, resources: rested().resources })
  })
  it('changes nothing for someone already rested, or never hurt', () => {
    expect(longRestPatch(rested())).toEqual({})
    expect(longRestPatch({ ...rested(), current_hp: null })).toEqual({})
  })
  it('leaves HP alone without a max', () => {
    expect(longRestPatch({ ...rested(), max_hp: null, current_hp: null })).toEqual({})
  })
})

describe('a short rest', () => {
  it('adds what was rolled, never past the max, and keeps temp HP', () => {
    expect(shortRestPatch(pc(), 9, {})).toEqual({ current_hp: 29 })
    expect(shortRestPatch(pc(), 99, {})).toEqual({ current_hp: 38 })
    expect(shortRestPatch(pc(), -4, {})).toEqual({})
  })
  it('gives back only the uses picked', () => {
    const { resources } = shortRestPatch(pc(), 0, { 'Wild Shape': 1, 'Luck': 1, 'Nope': 1 })
    expect(resources!.uses).toEqual({ 'Wild Shape': { max: 2, used: 1 }, 'Luck': { max: 3, used: 0 } })
    expect(resources!.slots[1]!.used).toBe(3)
  })
})

describe('undoing a rest', () => {
  it('knows what was there before', () => {
    const before = pc()
    const patch = longRestPatch(before)
    expect(beforeRest(before, patch)).toEqual({ current_hp: 20, temp_hp: 5, resources: before.resources })
    expect(beforeRest(before, { current_hp: 38 })).toEqual({ current_hp: 20 })
  })
  it('is off once something changed since', () => {
    const patch = longRestPatch(pc())
    expect(sameAsRest(rested(), patch)).toBe(true)
    expect(sameAsRest({ ...rested(), current_hp: 30 }, patch)).toBe(false)
    const cast = rested()
    cast.resources.slots[1]!.used = 1
    expect(sameAsRest(cast, patch)).toBe(false)
  })
})
