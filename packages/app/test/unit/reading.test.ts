import { describe, expect, it } from 'vitest'
import { readingKey, readPerson } from '~~/types/reading'

const words = (s: string) => s.replace(/[*\-•]/g, ' ').split(/\s+/).filter(Boolean).sort()
const all = (text: string) => {
  const r = readPerson(text)
  return [r.title, r.tag, ...r.bits.map(b => b.text), ...r.wants.map(w => `Wants ${w}`), r.rest].join(' ')
}
const of = (text: string, part: string, chosen = {}) => readPerson(text, chosen).bits.filter(b => b.part === part).map(b => b.text)

const LONG = `**The Lamp Keeper**

Stubborn old keeper who climbs the tower every dusk

Known all over the harbor, Orrin has kept the lamp for thirty years. He keeps to himself.

Speaks in short sentences and wipes his hands before shaking yours.

Squat, with a grey beard and scarred knuckles. His boots are always damp.

- **Wants** to be left alone.
- **Secret:** he let the lamp go out once.`

const SHORT = `Runs the herb stall.

Calm and dry, never gossips. Human, 52. Brown skin, dark hair in a bun, reading spectacles. Green dress and apron.

- Still has an old order on the books.`

describe('someone\'s description, sorted for reading', () => {
  it('knows how to play them from how they look and who they are', () => {
    const r = readPerson(LONG)
    expect(r.title).toBe('The Lamp Keeper')
    expect(r.tag).toMatch(/^Stubborn old keeper/)
    expect(of(LONG, 'about')).toEqual([expect.stringMatching(/^Known all over/)])
    expect(of(LONG, 'play')).toEqual([expect.stringMatching(/^Speaks in short/)])
    expect(of(LONG, 'look')).toEqual([expect.stringMatching(/^Squat, with/)])
    expect(of(LONG, 'hidden')).toEqual(['**Secret:** he let the lamp go out once.'])
    expect(r.wants).toEqual(['to be left alone.'])
  })

  it('takes one paragraph apart where the looks begin', () => {
    expect(of(SHORT, 'play')).toEqual(['Calm and dry, never gossips.'])
    expect(of(SHORT, 'look')).toEqual([expect.stringMatching(/^Human, 52\. Brown skin.*apron\.$/)])
    expect(of(SHORT, 'about')).toEqual(['Still has an old order on the books.'])
  })

  it('keeps every word', () => {
    for (const text of [LONG, SHORT, 'Just a guard.', 'One.\n\nTwo talks.\n\n## Past\n\nWas a sailor.\n\n- **Knows** Dr. Vex. Tall.']) expect(words(all(text))).toEqual(words(text))
  })

  it('leaves sections with a heading alone', () => {
    const r = readPerson('A smith.\n\nLaughs a lot.\n\n## Past\n\nWas a sailor with a red beard and a scar.')
    expect(r.rest).toBe('## Past\n\nWas a sailor with a red beard and a scar.')
    expect(r.bits.map(b => b.part)).toEqual(['play'])
  })

  it('a paragraph moved by hand stays there', () => {
    const para = 'Known all over the harbor, Orrin has kept the lamp for thirty years. He keeps to himself.'
    expect(of(LONG, 'hidden', { [readingKey(para)]: 'hidden' })).toContain(para)
  })
})
