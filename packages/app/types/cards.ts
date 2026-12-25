// People cards: a few short lines per person, in slots the DM names. Written
// once on the person, shown wherever they turn up (scenes, Tonight, side panel).

export interface CardSlot {
  key: string
  label: string
  color: string
  /** Older names this slot also goes by in written text ("Manner: ...") */
  also?: string[]
}
export type CardLines = Record<string, string>

export const DEFAULT_CARD_SLOTS: CardSlot[] = [
  { key: 'look', label: 'Look', color: '#2fa8b5', also: ['looks', 'appearance'] },
  { key: 'talk', label: 'Talk', color: '#e5704b', also: ['manner', 'voice', 'talks'] },
  { key: 'wants', label: 'Wants', color: '#4f8fe0', also: ['want', 'goal'] },
  { key: 'knows', label: 'Knows', color: '#9575cd', also: ['know'] },
]
export const MAX_CARD_SLOTS = 8
export const MAX_CARD_LINE = 2000

/** A reminder on the person or place it's about: "doesn't link the hull to Honor yet" */
export interface NotYet {
  id: number
  entity_id: number
  entity_name: string
  entity_type: string
  text: string
}

export interface CardData {
  slots: CardSlot[]
  cards: Record<number, CardLines>
  /** How to play the ones without card lines, from their description */
  plays: Record<number, string>
  notYet: NotYet[]
}

export function cleanSlots(value: unknown): CardSlot[] {
  const seen = new Set<string>()
  const out: CardSlot[] = []
  for (const raw of Array.isArray(value) ? value : []) {
    const s = raw as Partial<CardSlot> | null
    const label = String(s?.label ?? '').replace(/\s+/g, ' ').trim().slice(0, 24)
    const key = String(s?.key ?? '').trim() || label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')
    if (!label || !/^[\p{L}\p{N}_-]{1,40}$/u.test(key) || seen.has(key) || out.length >= MAX_CARD_SLOTS) continue
    seen.add(key)
    const slot: CardSlot = { key, label, color: /^#[0-9a-f]{6}$/i.test(String(s?.color)) ? s!.color! : '#8a8f98' }
    const also = Array.isArray(s?.also) ? s.also.filter(a => typeof a === 'string' && a.trim()).slice(0, 8) : []
    if (also.length) slot.also = also
    out.push(slot)
  }
  return out.length ? out : DEFAULT_CARD_SLOTS.map(s => ({ ...s }))
}

/** The slot a written label belongs to: "LOOK", "Manner", a renamed slot's own name */
export function slotFor(label: string, slots: CardSlot[]): CardSlot | null {
  const l = label.trim().toLowerCase()
  return slots.find(s => s.label.toLowerCase() === l || s.key === l || s.also?.some(a => a.toLowerCase() === l)) ?? null
}

/** Lines for the same slot: added below, never twice */
export function addLine(old: string | undefined, line: string): string {
  const text = line.trim()
  if (!old?.trim()) return text
  return old.toLowerCase().includes(text.toLowerCase()) ? old : `${old.trim()}\n${text}`
}

/**
 * "Look: burn scars on the hands. Manner: laughs at bad news." inside a
 * description: what would go on the card, and the description without it.
 */
export function cardFromDescription(text: string | null | undefined, slots: CardSlot[]): { lines: CardLines, rest: string } {
  const lines: CardLines = {}
  const labels = slots.flatMap(s => [s.label, s.key, ...(s.also ?? [])]).map(l => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!text || !labels.length) return { lines, rest: text ?? '' }
  // A label starts a line or a sentence; it runs to the next label or the end of its line
  const start = new RegExp(`(^|[.!?"”]\\s+)(?:[-•]\\s*)?(?:\\*\\*)?(${labels.join('|')})(?:\\*\\*)?:(?:\\*\\*)?\\s*`, 'gi')
  const rest = text.split('\n').map((line) => {
    const hits = [...line.matchAll(start)]
    // "Appearance:" on its own line is a heading, not a card line
    if (!hits.length || (hits.length === 1 && hits[0]!.index! + hits[0]![0].length >= line.trimEnd().length)) return line
    hits.forEach((m, i) => {
      const from = m.index! + m[0].length
      const next = hits[i + 1]
      const to = next ? next.index! + next[1]!.trimEnd().length : line.length
      const slot = slotFor(m[2]!, slots)
      const said = line.slice(from, to).trim()
      if (slot && said) lines[slot.key] = addLine(lines[slot.key], said)
    })
    return line.slice(0, hits[0]!.index! + hits[0]![1]!.trimEnd().length).trimEnd()
  })
  return { lines, rest: rest.join('\n').replace(/\n{3,}/g, '\n\n').trim() }
}

/** Longer than this and it's their story, not a note on how to play them */
const PLAY_MAX = 320
const isBullet = (l: string) => /^\s*[-*•]\s+/.test(l)

/**
 * A description written as "who they are", a blank line, "how to play them", and maybe
 * a few bullets ("- **Wants** to win"): the second part and its bullets, for their card.
 */
export function playFromDescription(text: string | null | undefined): string {
  const blocks = (text ?? '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)
  const [first, ...more] = (blocks[1] ?? '').split('\n')
  // A heading or a "Label: ..." list is something else
  if (!first || first.length > PLAY_MAX || isBullet(first) || /^#|:$/.test(first) || HEADING.test(first) || /^\p{Lu}[^\s:]*(?:\s[^\s:]+)?:\s/u.test(first) || !more.every(isBullet)) return ''
  const after = blocks[2]?.split('\n') ?? []
  return [first, ...(more.length || !after.every(isBullet) ? more : after)].join('\n')
}

const HEADING = /^[^\p{Ll}]*\p{Lu}[^\p{Ll}]*$/u
const letters = (s: string) => s.replace(/[^\p{L}\s]/gu, '').trim().toLowerCase()

/** "MERRY", "LOVEDAY HOSKEN: Chapter Keeper. Halfling" → who the section is about */
function personOf(line: string, people: Array<{ id: number, name: string }>): { id: number, name: string } | null {
  const head = line.split(':')[0]!.trim()
  if (head.length < 3 || head.length > 60 || !HEADING.test(head)) return null
  const said = letters(head)
  const fits = people.filter((p) => {
    const name = letters(p.name)
    return name === said || name.split(/\s+/)[0] === said
  })
  return fits.length === 1 ? fits[0]! : null
}

/**
 * A scene that spells people out ("MERRY / - LOOK: ... / - TALK: ..."): which
 * lines belong on whose card, and the scene without them. Everything else in a
 * person's section stays in the scene; a heading left with nothing goes too.
 */
export function cardsFromScene(body: string | null | undefined, people: Array<{ id: number, name: string }>, slots: CardSlot[]): { cards: Array<{ id: number, name: string, lines: CardLines }>, rest: string } {
  const found = new Map<number, { id: number, name: string, lines: CardLines }>()
  const out: string[] = []
  let person: { id: number, name: string } | null = null
  let headAt = -1
  let moved = 0
  const closeSection = () => {
    // Only the bare name is left: take it out along with the blank lines under it
    if (person && moved && headAt >= 0 && !out[headAt]!.includes(':') && out.slice(headAt + 1).every(isBlank)) out.length = headAt
    person = null
    moved = 0
  }
  for (const line of (body ?? '').split('\n')) {
    const t = line.trim()
    const who = personOf(t, people)
    const heading = !!who || (!/^[-•*]/.test(t) && t.length >= 3 && HEADING.test(t.split(':')[0]!.replace(/\s+\([^()]*\)$/, '')) && letters(t).length >= 3)
    if (heading) {
      closeSection()
      person = who
      headAt = out.length
      out.push(line)
      continue
    }
    const m = person && t.match(/^(?:[-•*]\s*)?(?:\*\*)?([\p{L} ]{2,24}?)(?:\*\*)?:(?:\*\*)?\s+(.+)$/u)
    const slot = m ? slotFor(m[1]!, slots) : null
    if (person && m && slot) {
      const card = found.get(person.id) ?? { id: person.id, name: person.name, lines: {} }
      card.lines[slot.key] = addLine(card.lines[slot.key], m[2]!)
      found.set(person.id, card)
      moved++
      continue
    }
    out.push(line)
  }
  closeSection()
  return { cards: [...found.values()], rest: out.join('\n').trim() }
}

const isBlank = (l: string) => /^[\s\u2800\u200B\u3164]*$/.test(l)
