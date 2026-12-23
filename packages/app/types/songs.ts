export interface ChordPart { chord: string, text: string }
const CHORD = /\[([A-G][#b]?(?:maj|min|m|sus|add|dim|aug)?\d*(?:\/[A-G][#b]?)?)\]/

/** "[G]Down by the [Em]water" → lines of words, each with the chord that goes over it */
export function chordLines(words: string): ChordPart[][] {
  return words.replace(/\r/g, '').split('\n').map((line) => {
    // Splitting on a group gives: words, chord, words, chord, words …
    const bits = line.split(CHORD)
    const out: ChordPart[] = bits[0] ? [{ chord: '', text: bits[0] }] : []
    for (let i = 1; i < bits.length; i += 2) out.push({ chord: bits[i]!, text: bits[i + 1] ?? '' })
    return out
  })
}
