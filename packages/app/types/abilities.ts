// What a champion can do, read from their own sheet, and the official rules that go with it.
// The sheet stays the one place to write: nothing here is a second copy of it.

export type RuleKind = 'spell' | 'feature' | 'feat' | 'trait' | 'condition' | 'mastery'

/** One entry of the official rules (server/assets/srd-rules.json) */
export interface OfficialRule {
  kind: RuleKind
  name: string
  text: string
  /** Class, subclass or species it belongs to */
  from?: string
  level?: number
  school?: string
  cast?: string
  range?: string
  comps?: string
  duration?: string
  conc?: boolean
  ritual?: boolean
  classes?: string[]
  /** 2014 wording, for what the 2024 rules renamed or dropped */
  old?: boolean
}

/** A feature or spell as it's written on a champion's sheet */
export interface SheetAbility {
  name: string
  kind: 'feature' | 'spell'
  /** The heading it stands under: "Monk", "Circle of Spores", "Cantrips" */
  group: string
  /** Spell level (0 = cantrip) or the class level it came at */
  level: number | null
  text: string
}

export interface ChampionAbilities { id: number, name: string, abilities: SheetAbility[] }

/** What the app keeps in memory: who can do what, and the names of the official rules */
export interface RuleIndexData {
  champions: ChampionAbilities[]
  /** Names the DM wrote their own text for */
  notes: string[]
  official: Array<[name: string, kind: RuleKind]>
}

/** Everything known about one name */
export interface RuleDetail {
  name: string
  kind: RuleKind | null
  /** The DM's own text, on top of everything else */
  note: string
  sheets: Array<{ id: number, champion: string } & SheetAbility>
  official: OfficialRule[]
}

/** Which rule a name points at. `level` instead of a real name = "their spells of that level" */
export interface RuleRef { name: string, owner?: number, kind?: RuleKind, level?: number }

export const RULE_LOOKS: Record<RuleKind, { icon: string, color: string }> = {
  spell: { icon: 'mdi-auto-fix', color: '#9575cd' },
  feature: { icon: 'mdi-star-four-points', color: '#26a69a' },
  feat: { icon: 'mdi-medal', color: '#d19a2a' },
  trait: { icon: 'mdi-dna', color: '#5fa84d' },
  condition: { icon: 'mdi-alert-circle-outline', color: '#e5704b' },
  mastery: { icon: 'mdi-sword', color: '#a08b76' },
}

/** The same thing written two ways: "Traveller’s Step", "traveller's step (1/day)" */
export function ruleKey(name: string): string {
  return name.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** "Pact slots (level 1)" → 1. Slots are spells to pick from, not an ability of their own */
export function slotLevel(name: string): number | null {
  const m = /\bslots?\b.*?(\d)/i.exec(name)
  return m ? Number(m[1]) : null
}

const FEATURES = /features|traits|abilities|talents|feats/i
const SPELLS = /spell|cantrip|magic/i
/** Headings whose bullets are lists of words, not things a champion can do */
const LISTS = /proficienc|language|inventory|equipment|notes|skills|ability scores|at a glance/i
/** Sheet lines that ask a question or hold a choice, not an ability */
const NOT_AN_ABILITY = /^(?:coming at|ability score|skill|skills|choice|weapons?|feat|player note|vessel type|physical change|note)\b/i

const plain = (s: string) => s.replace(/\*\*|__/g, '').trim()

/** "Trial of the Grasses (1st)" → its name and the level it came at */
function nameAndLevel(raw: string): { name: string, level: number | null } {
  const m = /\((\d+)(?:st|nd|rd|th)\b[^)]*\)/.exec(raw)
  return { name: raw.replace(/\s*\([^)]*\)\s*$/, '').trim(), level: m ? Number(m[1]) : null }
}

/**
 * Reads what a champion can do from a sheet written in Markdown:
 * bullets with a bold name under "Features & Traits", the spell tables, and
 * "**Name** — what it does" lines anywhere (gifts written in the DM notes).
 */
export function parseSheet(text: string): SheetAbility[] {
  const out: SheetAbility[] = []
  let heading = ''
  let group = ''
  /** The columns of the table we're in */
  let columns: string[] | null = null
  /** The bullet that nested ones belong to */
  let parent: SheetAbility | null = null

  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const title = /^#{1,6}\s+(.+)$/.exec(line)
    if (title) {
      heading = plain(title[1]!)
      group = ''
      columns = parent = null
      continue
    }

    if (/^\s*\|/.test(line)) {
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(plain)
      if (cells.every(c => /^:?-*:?$/.test(c)) && cells.some(c => c)) continue
      if (!columns) {
        columns = cells.map(c => c.toLowerCase())
        continue
      }
      const cell = (name: string) => cells[columns!.indexOf(name)] ?? ''
      if (!columns.includes('spell') || !cell('spell')) continue
      const level = /\d/.exec(cell('level'))
      out.push({
        name: cell('spell'),
        kind: 'spell',
        group: group || heading,
        level: level ? Number(level[0]) : /cantrip/i.test(`${cell('level')} ${group}`) ? 0 : null,
        text: cell('notes'),
      })
      continue
    }
    columns = null

    const gift = /^\*\*([^*]+)\*\*\s+[—–-]\s+(\S.{19,})$/.exec(line)
    if (gift) {
      out.push({ ...nameAndLevel(gift[1]!), kind: 'feature', group, text: gift[2]! })
      parent = null
      continue
    }

    const bullet = /^(\s*)[-*•]\s+\*\*(.+?)\*\*:?\s*(.*)$/.exec(line)
    if (bullet) {
      if (LISTS.test(heading) || !(FEATURES.test(heading) || SPELLS.test(heading))) continue
      // "**Name (3rd):** text" and "**Pirate Archetype (3rd): Buccaneer**"
      const [, first = '', rest = ''] = /^([^:]+):?\s*(.*)$/.exec(bullet[2]!) ?? []
      const body = [rest, bullet[3]!].filter(Boolean).join(' ').trim()
      const nested = !!bullet[1] && !!parent
      if (nested && body) parent!.text += `${parent!.text ? '\n' : ''}- **${first.trim()}:** ${body}`
      if (NOT_AN_ABILITY.test(first) || (nested && body.length < 25)) continue
      const ability: SheetAbility = { ...nameAndLevel(first), kind: 'feature', group, text: body }
      out.push(ability)
      if (!nested) parent = ability
      continue
    }

    // "**Monk**" or "**Prepared Spells** (7, plus circle spells)"
    const label = /^\*\*([^*:]+)\*\*(?:\s*\(.*\))?\s*$/.exec(line)
    if (label) {
      group = label[1]!.replace(/\s+\d+$/, '').trim()
      parent = null
    }
  }
  return out
}

/** Names a sheet entry answers to: "Flurry of Blows / Patient Defense" is two abilities on one line */
export function abilityKeys(a: Pick<SheetAbility, 'name' | 'kind'>): string[] {
  const whole = ruleKey(a.name)
  return a.kind === 'feature' && a.name.includes(' / ') ? [whole, ...a.name.split(' / ').map(ruleKey)] : [whole]
}
