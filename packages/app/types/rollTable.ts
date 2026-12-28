// Roll tables: "d20 rumors at the docks", "random street encounter", "loot in the crypt"

export interface RollTableRow {
  id?: number
  min: number
  max: number
  result: string
  /** Marked as one that matters */
  starred?: boolean
}

export interface RollTableTag {
  kind: 'entity' | 'session'
  ref_id: number
  name: string
  /** Entity type (Quest, Location, NPC …) or 'Session' */
  type: string
  image?: string | null
}

export interface RollTable {
  id: number
  name: string
  category: string | null
  description: string | null
  /** The die rolled ("d20", "2d6"); null = sized to the rows */
  dice: string | null
  /** Column headings after the roll column (empty = just "Result") */
  columns: string[]
  rows: RollTableRow[]
  tags: RollTableTag[]
  starred: boolean
  updated_at: string
}

/** The die that covers the rows: the table's own, or 1..highest */
export function tableDice(t: Pick<RollTable, 'dice' | 'rows'>): string {
  if (t.dice && parseDice(t.dice)) return t.dice
  const top = Math.max(1, ...t.rows.map(r => r.max))
  return `d${top}`
}

export function parseDice(dice: string): { count: number, sides: number, bonus: number } | null {
  const m = dice.replace(/\s+/g, '').toLowerCase().match(/^(\d*)d(\d+)([+-]\d+)?$/)
  if (!m) return null
  const count = Number(m[1] || 1)
  const sides = Number(m[2])
  if (count < 1 || count > 20 || sides < 2 || sides > 1000) return null
  return { count, sides, bonus: Number(m[3] || 0) }
}

export function rollDice(dice: string, random: () => number = Math.random): { total: number, rolls: number[] } {
  const d = parseDice(dice) ?? { count: 1, sides: 20, bonus: 0 }
  const rolls = Array.from({ length: d.count }, () => 1 + Math.floor(random() * d.sides))
  return { total: rolls.reduce((a, b) => a + b, 0) + d.bonus, rolls }
}

/** A row's cells: "Round 1 | CON Save DC 10" → two columns */
export function cellsOf(result: string): string[] {
  return result.split(/\s*\|\s*/).map(c => c.trim())
}

/** Headings from a pasted header line ("| d8 | Round | Save |", "Roll | Result | Effect"), without the roll column */
export function parseHeader(text: string): string[] | null {
  const first = text.split(/\r?\n/).map(l => l.trim()).find(Boolean)
  if (!first || !first.includes('|')) return null
  const cells = first.replace(/^\|\s*/, '').replace(/\s*\|$/, '').split(/\s*\|\s*/)
  if (cells.length < 2 || !/^(\d*d\d+|roll|#|no\.?|number)$/i.test(cells[0]!)) return null
  const rest = cells.slice(1).filter(Boolean)
  return rest.length ? rest : null
}

/** "Round | Save" typed by hand → clean headings */
export function cleanColumns(v: unknown): string[] {
  const list = Array.isArray(v) ? v : typeof v === 'string' ? v.split('|') : []
  return list.map(x => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 8)
}

/** What was typed for a roll, as a number. On a d100 "00" is 100, the way the dice show it. */
export function typedRoll(typed: string, dice: string): number | null {
  const v = typed.trim()
  if (!/^\d{1,4}$/.test(v)) return null
  return /^0+$/.test(v) && parseDice(dice)?.sides === 100 ? 100 : Number(v)
}

export function rowFor(rows: RollTableRow[], n: number): RollTableRow | null {
  return rows.find(r => n >= r.min && n <= r.max) ?? null
}

/**
 * Pasted text → rows. Understands "1 | text", "1-4: text", "01–05 text", "11. text",
 * Markdown tables ("| 1–2 | text |"), or plain lines (numbered 1, 2, 3 …).
 */
export function parseRows(text: string): RollTableRow[] {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    .filter(l => !/^\|?\s*:?-{2,}/.test(l)) // markdown separator rows
  const numbered: RollTableRow[] = []
  const plain: string[] = []
  for (const raw of lines) {
    const line = raw.replace(/^\|\s*/, '').replace(/\s*\|$/, '')
    const m = line.match(/^(\d{1,4})\s*(?:[-–—]|to)\s*(\d{1,4})\s*(?:[|:.)\t]|\s)\s*(.+)$/i)
      ?? line.match(/^(\d{1,4})()\s*(?:[|:.)\t]|\s)\s*(.+)$/)
    if (m) {
      const min = Number(m[1])
      const max = m[2] ? Number(m[2]) : min
      const result = m[3]!.replace(/\s*\|\s*/g, ' | ').trim()
      if (result && !/^(d\d+|roll|result|#)$/i.test(result)) numbered.push({ min: Math.min(min, max), max: Math.max(min, max), result })
    }
    else if (!/^(\d*d\d+|roll|result)\b|^#/i.test(line)) {
      plain.push(line)
    }
  }
  if (numbered.length) return numbered
  return plain.map((result, i) => ({ min: i + 1, max: i + 1, result }))
}

export interface RollCell {
  /** Words the DM says to the table, in quotes */
  aloud: boolean
  /** How true a rumor is, when the cell starts with that */
  truth: 'true' | 'half' | 'false' | 'flavor' | null
  text: string
}

/** What one part of a row is for: said at the table, a verdict, or a note */
export function readCell(cell: string): RollCell {
  const m = cell.match(/^(true|half|false|flavor)\b(?!\s+[a-z])[.:,]?\s*(.*)$/i)
  if (m) return { aloud: false, truth: m[1]!.toLowerCase() as RollCell['truth'], text: m[2]! }
  return { aloud: /^["“„«]/.test(cell), truth: null, text: cell }
}

/** Where a row sits between the lowest and the highest result, 0 to 1 */
export function rowHeight(rows: RollTableRow[], row: RollTableRow): number {
  const low = Math.min(...rows.map(r => r.min))
  const high = Math.max(...rows.map(r => r.max))
  return high > low ? ((row.min + row.max) / 2 - low) / (high - low) : 0
}

/** The drawing closest to the table's die */
export function dieIcon(dice: string): string {
  const sides = parseDice(dice)?.sides ?? 20
  return `mdi-dice-d${[4, 6, 8, 10, 12, 20].find(n => sides <= n) ?? 10}` // d100 is rolled with d10s
}

/** The person or place a table is about: tagged to it, and named in its title */
export function faceOf(t: Pick<RollTable, 'name' | 'tags'>): RollTableTag | null {
  const title = t.name.toLowerCase()
  const says = (word: string) => word.length > 2 && title.includes(word.toLowerCase())
  return t.tags.find(g => g.type === 'NPC' && says(g.name.split(' ')[0]!))
    ?? t.tags.find(g => g.kind === 'entity' && g.type !== 'NPC' && says(g.name.replace(/^the /i, '')))
    ?? null
}

export interface RollButton<P> {
  key: string
  name: string
  tables: RollTable[]
  /** One table per champion: the champions, in the order of the tables */
  who: P[]
}

/** "Cards: Ann", "Cards: Ben" → one button "Cards" that asks for whom; everything else stays as it is */
export function rollButtons<P extends { name: string }>(tables: RollTable[], champions: P[]): RollButton<P>[] {
  const mine = (t: RollTable) => {
    const m = t.name.match(/^(.+?)\s*[:–-]\s+(.+)$/)
    const who = m && champions.find(c => [c.name, c.name.split(' ')[0]].some(n => n!.toLowerCase() === m[2]!.trim().toLowerCase()))
    return who ? { set: m[1]!.trim(), who } : null
  }
  const out: RollButton<P>[] = []
  for (const t of tables) {
    const m = mine(t)
    const key = `${m?.set.toLowerCase()}|${t.category ?? ''}`
    const known = m && out.find(b => b.key === key)
    if (known) {
      known.tables.push(t)
      known.who.push(m.who)
    }
    else {
      out.push({ key: m ? key : `${t.id}`, name: m ? m.set : t.name, tables: [t], who: m ? [m.who] : [] })
    }
  }
  // Only one of them: nothing to choose
  return out.map(b => (b.who.length === 1 ? { key: `${b.tables[0]!.id}`, name: b.tables[0]!.name, tables: b.tables, who: [] } : b))
}

const GROUP_ICONS: [RegExp, string][] = [
  [/chall|contest|game|drink/i, 'mdi-trophy-outline'], [/social|gossip|rumou?r|talk|chat|overheard/i, 'mdi-chat-outline'], [/city|town|street|village/i, 'mdi-city-variant-outline'],
  [/fortune|tarot|card|omen|proph/i, 'mdi-cards-playing-outline'], [/loot|treasure|reward|item/i, 'mdi-treasure-chest-outline'], [/encounter|combat|fight|monster/i, 'mdi-sword-cross'],
  [/sea|ship|sail|ocean|water/i, 'mdi-sail-boat'], [/weather|sky|storm/i, 'mdi-weather-partly-cloudy'], [/travel|road|wild|forest/i, 'mdi-map-outline'], [/name|people|npc/i, 'mdi-account-outline'],
]
export function groupIcon(category: string): string {
  return GROUP_ICONS.find(([re]) => re.test(category))?.[1] ?? 'mdi-dice-multiple-outline'
}
