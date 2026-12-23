import { describe, expect, it } from 'vitest'
import { parseFormattedText, parseInline } from '../../app/utils/formattedText'
import { sceneTone, stepForRoll, type LadderStep } from '../../app/utils/sceneBlocks'

describe('parseFormattedText', () => {
  it('turns short "Label:" lines, all-caps lines and # lines into headings', () => {
    const blocks = parseFormattedText('Culture:\nSome text.\n\nDAMASK ROW (TENT 4)\n## Secrets')
    expect(blocks.map(b => b.kind)).toEqual(['heading', 'paragraph', 'heading', 'heading'])
    expect(blocks[0]).toEqual({ kind: 'heading', parts: [{ text: 'Culture' }] })
    expect(blocks[3]).toEqual({ kind: 'heading', parts: [{ text: 'Secrets' }] })
  })

  it('gives "Label: value" lines a bold label', () => {
    expect(parseFormattedText('Leader: Evander')).toEqual([
      { kind: 'labeled', label: 'Leader', parts: [{ text: 'Evander' }] },
    ])
  })

  it('does not treat a sentence with a colon as a label', () => {
    const [b] = parseFormattedText('The truth is simple: she is the Spire.')
    expect(b!.kind).toBe('paragraph')
  })

  it('groups bullets and keeps paragraphs apart', () => {
    const blocks = parseFormattedText('Intro line\n- one\n▸ two\nAfter')
    expect(blocks.map(b => b.kind)).toEqual(['paragraph', 'bullets', 'paragraph'])
    expect(blocks[1]).toEqual({ kind: 'bullets', items: [[{ text: 'one' }], [{ text: 'two' }]] })
  })

  it('keeps line breaks inside a paragraph', () => {
    const [b] = parseFormattedText('first\nsecond')
    expect(b).toEqual({ kind: 'paragraph', lines: [[{ text: 'first' }], [{ text: 'second' }]] })
  })

  it('handles empty input', () => {
    expect(parseFormattedText(null)).toEqual([])
    expect(parseFormattedText('')).toEqual([])
  })
})

describe('parseInline', () => {
  it('splits **bold** runs', () => {
    expect(parseInline('a **b** c')).toEqual([{ text: 'a ' }, { text: 'b', bold: true }, { text: ' c' }])
  })
})

describe('entry links', () => {
  it('turns {{npc:12}} into a link part', () => {
    expect(parseInline('{{npc:88}} cooks for everyone')).toEqual([
      { text: '', link: { type: 'npc', id: 88 } },
      { text: ' cooks for everyone' },
    ])
  })
  it('keeps links bold inside **bold**', () => {
    expect(parseInline('**Met {{npc:5}}**')).toEqual([
      { text: 'Met ', bold: true },
      { text: '', bold: true, link: { type: 'npc', id: 5 } },
    ])
  })
  it('ignores link codes when spotting all-caps headings', () => {
    expect(parseFormattedText('BREAKFAST WITH {{npc:88}}')[0]!.kind).toBe('heading')
  })

  it('two blank lines, or a line with an invisible character, leave a gap', () => {
    const kinds = (text: string) => parseFormattedText(text).map(b => b.kind)
    expect(kinds('One.\n\nTwo.')).toEqual(['paragraph', 'paragraph'])
    expect(kinds('One.\n\n\nTwo.')).toEqual(['paragraph', 'gap', 'paragraph'])
    expect(kinds('One.\n\u2800\nTwo.')).toEqual(['paragraph', 'gap', 'paragraph'])
    expect(kinds('\n\n\nOne.\n\n\n')).toEqual(['paragraph'])
  })
})

describe('roll ladders and scene blocks', () => {
  it('turns steps in a row into a ladder, named by the ROLL line', () => {
    const blocks = parseFormattedText('ROLL: Insight\nfail: he shrugs\n- 10: he looks away\n**15:** he knows her\n\nHe leaves.')
    expect(blocks[0]).toMatchObject({ kind: 'ladder', title: 'Insight', steps: [{ label: 'fail', min: null }, { label: '10', min: 10 }, { label: '15', text: 'he knows her' }] })
    expect(blocks).toHaveLength(2)
    expect(parseFormattedText('10: only one line').map(b => b.kind)).toEqual(['paragraph'])
    expect(parseFormattedText('ROLL: Insight, then talk')[0]!.kind).toBe('labeled')
  })
  it('lights up the step a roll lands on', () => {
    const steps = (t: string) => (parseFormattedText(t)[0] as { steps: LadderStep[] }).steps
    const dc = steps('fail: a\n10: b\n15: c\n20: d')
    expect([3, 10, 14, 27].map(r => stepForRoll(dc, r))).toEqual([0, 1, 1, 3])
    const chart = steps('- 1-2: holds\n- 3-4: side path\n- 5-6: old arch')
    expect([2, 3, 6, 9].map(r => stepForRoll(chart, r))).toEqual([0, 1, 2, -1])
  })
  it('keeps a lower-case note in brackets on a caps heading', () => {
    expect(parseFormattedText('ENDING (if they go to the mill)\n- Lights out').map(b => b.kind)).toEqual(['heading', 'bullets'])
    expect(parseFormattedText('He waits (if they go)')[0]!.kind).toBe('paragraph')
  })

  it('knows the headings scenes are built from', () => {
    expect(['HIDDEN', 'WHO\'S HERE', 'ENDING (if they reach the cottage)', 'DON\'T', 'IF HENRY ASKS', 'THE FLOWER'].map(h => sceneTone(h)?.key ?? null)).toEqual(['hidden', 'who', 'ending', 'dont', 'if', null])
  })
  it('makes the label of a bullet bold', () => {
    expect(parseFormattedText('- LOOK: horns')).toEqual([{ kind: 'bullets', items: [[{ text: 'LOOK:', bold: true }, { text: ' horns' }]] }])
  })
})
