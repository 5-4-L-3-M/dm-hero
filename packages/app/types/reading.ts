/**
 * Someone's description, sorted for reading: how to play them, how they look, who they
 * are, what's hidden. Every word stays; only the order changes, and nothing is written back.
 */
export const READING_PARTS = ['play', 'look', 'about', 'hidden'] as const
export type ReadingPart = typeof READING_PARTS[number]
export interface ReadingBit { part: ReadingPart, text: string, /** Told apart by its first words, so a choice made by hand sticks */ key: string }
export interface Reading {
  /** "**The Ballet Mistress**" on top */
  title: string
  /** The one line that says what they do */
  tag: string
  bits: ReadingBit[]
  /** What they want, right where they're played */
  wants: string[]
  /** From the first heading on: its own sections, shown as before */
  rest: string
}

export const readingKey = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 48)

const LOOKS = /\b(skin(?:ned)?|hair(?:ed)?|eyes?|beard(?:ed)?|braids?|curls|freckle\w*|shoulder\w*|face[ds]?|faced|scar(?:s|red)?|horns?|clean-shaven|wears?|dress(?:ed)?|coat|cloak|gown|apron|robes?|shawl|spectacles|goggles|boots|bodice|jaw|tall|squat|slender|stocky|lanky|fingers|knuckles|haut|haare?|augen|bart|narben?|trägt|kleid|mantel|umhang|robe|schürze|groß|gesicht|schultern?)\b/giu
const HIDDEN = /^(?:\*\*)?(?:secret(?:ly)?|hidden|hides|dm only|geheim(?:nis)?|verborgen|verbirgt)\b/iu
const WANTS = /^(?:\*\*)?(?:wants?|goal|will|möchte|ziel)\b/iu
const isBullet = (l: string) => /^\s*[-*•]\s+/.test(l)
// A line that opens its own section: "## Past", "HOOKS", "**Background**", "Manner:"
const isHeading = (l: string) => /^#{1,4}\s/.test(l) || /^\*\*[^*]+\*\*:?$/.test(l) || (/^[^\p{Ll}]*$/u.test(l) && /\p{Lu}{3}/u.test(l)) || (l.length < 60 && /^[^.!?]+:$/.test(l))

const lookWords = (s: string) => new Set((s.match(LOOKS) ?? []).map(w => w.toLowerCase())).size
/** "Dr. Vex" and "St. Ives" don't end a sentence */
const sentences = (s: string) => s.match(/(?:\b(?:Mr|Mrs|Ms|Dr|St|Prof|Sgt|Capt|Lt|Jr|Sr|Nr|Hr|Fr|ca|z\.\s?B)\.|[^.!?…]|[.!?…](?!["”’')\]]*(?:\s|$)))+[.!?…]*["”’')\]]*\s*/gu) ?? [s]

/** "Calm and dry, never gossips. Fair skin, long braid. Blue dress." → what to play, and what to see */
function splitLooks(text: string): [string, string] {
  if (text.includes('\n')) return lookWords(text) >= 2 ? ['', text] : [text, '']
  const parts = sentences(text)
  const looks = parts.map(lookWords)
  // The looks are the end of it: from the first sentence that's clearly about them
  let at = looks.findIndex((n, i) => n >= 2 || (n === 1 && (looks[i + 1] ?? 0) >= 1))
  if (at < 0) return [text, '']
  // "Human, 52." belongs to the looks
  if (at > 0 && parts[at - 1]!.trim().length < 34 && /\d/.test(parts[at - 1]!)) at--
  return [parts.slice(0, at).join('').trim(), parts.slice(at).join('').trim()]
}

export function readPerson(text: string | null | undefined, chosen: Record<string, string> = {}): Reading {
  const out: Reading = { title: '', tag: '', bits: [], wants: [], rest: '' }
  const blocks = (text ?? '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)
  const put = (part: ReadingPart, said: string) => {
    if (!said) return
    const key = readingKey(said)
    const own = READING_PARTS.find(p => p === chosen[key])
    out.bits.push({ part: own ?? part, text: said, key })
  }

  if (blocks.length && !blocks[0]!.includes('\n') && blocks[0]!.length < 90) {
    const bold = blocks[0]!.match(/^\*\*([^*]+)\*\*$/)
    if (bold && blocks[1] && !isBullet(blocks[1]!)) {
      out.title = bold[1]!.trim()
      blocks.shift()
    }
  }
  const cut = blocks.findIndex(b => isHeading(b.split('\n')[0]!.trim()))
  if (cut >= 0) out.rest = blocks.splice(cut).join('\n\n')
  // The first short paragraph says who they are
  if (blocks.length && !blocks[0]!.includes('\n') && blocks[0]!.length <= 170 && !isBullet(blocks[0]!)) out.tag = blocks.shift()!

  const plain: string[] = []
  const later: Array<() => void> = []
  for (const b of blocks) {
    const lines = b.split('\n')
    if (lines.every(isBullet)) {
      for (const l of lines) {
        const said = l.replace(/^\s*[-*•]\s+/, '').trim()
        if (WANTS.test(said)) out.wants.push(said.replace(/^\*\*([^*]+)\*\*:?\s*/, '').replace(/^wants?:?\s+/i, ''))
        else later.push(() => put(HIDDEN.test(said) ? 'hidden' : 'about', said))
      }
      continue
    }
    if (HIDDEN.test(b)) {
      later.push(() => put('hidden', b))
      continue
    }
    const [said, looks] = splitLooks(b)
    if (said) plain.push(said)
    if (looks) later.push(() => put('look', looks))
  }
  // How to play them comes last, after who they are; a single one is it when their line already said the rest
  const play = plain.length > 1 || out.tag || out.title ? plain.length - 1 : -1
  plain.forEach((p, i) => put(i === play ? 'play' : 'about', p))
  for (const f of later) f()
  return out
}
