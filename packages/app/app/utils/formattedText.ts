import type { Term } from './gameTerms'
import { ladderStep, type LadderStep } from './sceneBlocks'

/**
 * Turns plain description text into simple blocks for display, so entries
 * written as plain text still read with headings, labels and bullets:
 *
 * - "# Title" / "## Title"            → heading
 * - "Culture:" (short line, ends ":") → heading
 * - "DAMASK ROW (TENT 4)" (all caps)  → heading
 * - "- item" / "• item" / "▸ item"    → bullet
 * - "Leader: Sylas"                   → bold label + text
 * - "- LOOK: braid"                  → bullet with a bold label
 * - "ROLL: Insight" + "10: ..." lines → roll ladder (two or more steps in a row)
 * - "**bold**" inside any line        → bold
 * - "{{npc:12}}" inside any line       → link to that entry (shown by name)
 * - blank line                        → new paragraph
 * - two blank lines (or an invisible-character line) → a real gap
 *
 * Text is never treated as HTML.
 */
export type InlinePart = { text: string, bold?: boolean, link?: { type: string, id: number }, term?: Term }

export type TextBlock
  = | { kind: 'heading', parts: InlinePart[] }
    | { kind: 'paragraph', lines: InlinePart[][] }
    | { kind: 'bullets', items: InlinePart[][] }
    | { kind: 'labeled', label: string, parts: InlinePart[] }
    | { kind: 'ladder', title: string, steps: LadderStep[] }
    | { kind: 'gap' }

/** Nothing to see: spaces, or invisible characters typed to force an empty line */
const BLANK = /^[\s\u2800\u200B\u3164]*$/
const BULLET = /^\s*(?:[-*•▸▪►–]|\d+[.)])\s+(.*)$/
const MD_HEADING = /^\s*#{1,6}\s+(.+?)\s*#*\s*$/
// Up to 3 words before the colon, so "The truth is simple: …" stays a sentence
const LABELED = /^([A-Z][^\s:.!?]*(?:\s+[^\s:.!?]+){0,2}):\s+(\S.*)$/

/** "LOOK: ..." at the start of a bullet */
const BULLET_LABEL = /^(\p{Lu}[\p{Lu}\s'’]{2,24}:)(?=\s)/u

/** DM Hero's entry-link code, e.g. {{npc:12}} */
const LINK = /\{\{(\w+):(\d+)\}\}/g

function splitLinks(text: string, bold: boolean, out: InlinePart[]) {
  let last = 0
  for (const m of text.matchAll(LINK)) {
    if (m.index! > last) out.push(bold ? { text: text.slice(last, m.index), bold } : { text: text.slice(last, m.index) })
    const part: InlinePart = { text: '', link: { type: m[1]!.toLowerCase(), id: Number(m[2]) } }
    if (bold) part.bold = true
    out.push(part)
    last = m.index! + m[0].length
  }
  if (last < text.length) out.push(bold ? { text: text.slice(last), bold } : { text: text.slice(last) })
}

export function parseInline(line: string): InlinePart[] {
  const parts: InlinePart[] = []
  const re = /\*\*(.+?)\*\*/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(line))) {
    if (m.index > last) splitLinks(line.slice(last, m.index), false, parts)
    splitLinks(m[1]!, true, parts)
    last = m.index + m[0].length
  }
  if (last < line.length) splitLinks(line.slice(last), false, parts)
  return parts.length ? parts : [{ text: line }]
}

function isHeadingLine(line: string): string | null {
  const md = line.match(MD_HEADING)
  if (md) return md[1]!
  const t = line.trim()
  // A note in brackets may be lower case: "ENDING (if they go to the mill)"
  const said = t.replace(/\s+\([^()]*\)$/, '')
  if (t.length < 2 || said.length > 60 || t.length > 120) return null
  // "Culture:" — short label on its own line
  if (t.length <= 60 && t.endsWith(':') && !t.slice(0, -1).includes(':') && !/[.!?]/.test(t)) return t.slice(0, -1).trim()
  // "STR 15 DEX 16 CON 14" is a stat line
  if (/\b(?:STR|DEX|CON|INT|WIS|CHA)\s?\d/.test(t)) return null
  // "DAMASK ROW (TENT 4)" — shouted section titles
  const letters = said.replace(LINK, '').replace(/[^\p{L}]/gu, '')
  if (letters.length >= 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return t
  return null
}

export function parseFormattedText(text: string | null | undefined): TextBlock[] {
  const blocks: TextBlock[] = []
  if (!text) return blocks
  let para: InlinePart[][] | null = null
  let list: InlinePart[][] | null = null
  const flush = () => {
    if (para?.length) blocks.push({ kind: 'paragraph', lines: para })
    if (list?.length) blocks.push({ kind: 'bullets', items: list })
    para = null
    list = null
  }

  let blanks = 0
  const all = text.replace(/\r\n?/g, '\n').split('\n')
  for (let i = 0; i < all.length; i++) {
    const line = all[i]!.trimEnd()
    if (BLANK.test(line)) {
      flush()
      blanks += line.trim() ? 2 : 1
      continue
    }
    if (blanks > 1 && blocks.length) blocks.push({ kind: 'gap' })
    blanks = 0
    // Two or more steps in a row are a ladder; "ROLL: ..." above names it
    const roll = line.trim().match(/^(?:[-*•]\s+)?(?:\*\*)?(?:roll|check|wurf|probe)(?:\*\*)?:(?:\*\*)?\s*(.*)$/i)
    let at = roll ? i + 1 : i
    const steps: LadderStep[] = []
    for (let step; at < all.length && (step = ladderStep(all[at]!)); at++) steps.push(step)
    if (steps.length > 1) {
      flush()
      blocks.push({ kind: 'ladder', title: roll?.[1]?.replace(/\*\*/g, '').trim() ?? '', steps })
      i = at - 1
      continue
    }
    const heading = isHeadingLine(line)
    if (heading) {
      flush()
      blocks.push({ kind: 'heading', parts: parseInline(heading) })
      continue
    }
    const bullet = line.match(BULLET)
    if (bullet) {
      if (para) {
        blocks.push({ kind: 'paragraph', lines: para })
        para = null
      }
      list ??= []
      list.push(parseInline(bullet[1]!.replace(BULLET_LABEL, '**$1**')))
      continue
    }
    const labeled = line.trim().match(LABELED)
    if (labeled) {
      flush()
      blocks.push({ kind: 'labeled', label: labeled[1]!.trim(), parts: parseInline(labeled[2]!) })
      continue
    }
    if (list) {
      blocks.push({ kind: 'bullets', items: list })
      list = null
    }
    para ??= []
    para.push(parseInline(line.trim()))
  }
  flush()
  return blocks
}

/**
 * One-line plain text for card previews: markdown markers (**bold**, # headings,
 * bullets, `code`, [links](…), > quotes) removed and entry-link codes shown by name.
 */
export function cardText(text: string | null | undefined, nameOf?: (type: string, id: number) => string): string {
  if (!text) return ''
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(LINK, (_, type: string, id: string) => (nameOf ? nameOf(type.toLowerCase(), Number(id)) : ''))
    .split('\n')
    .map(l => l
      .replace(MD_HEADING, '$1')
      .replace(/^\s*>\s?/, '')
      .replace(BULLET, '$1')
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/(^|[^\w*])\*(?!\s)([^*]+?)\*(?!\w)/g, '$1$2')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/^\s*([-*_])\1{2,}\s*$/, '')
      .trim())
    .filter(Boolean)
    .join(' ')
}
