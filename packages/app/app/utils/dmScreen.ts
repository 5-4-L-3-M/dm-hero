import { CONDITIONS } from '~~/types/combat-conditions'
import { ABILITY_ICONS, CHECK_ICONS } from './checkIcons'
import { sceneTone } from './sceneBlocks'

/** One thing on the DM Screen: what it's called, and what the DM wrote about it */
export interface ScreenItem {
  label: string
  text: string
  /** "1d4 piercing · light · 2 gp", or a short list: shown as pills */
  facts?: string[]
  /** Its number in a numbered list */
  step?: string
}
export type ScreenBlock
  = | { kind: 'tiles' | 'rows' | 'lines', items: ScreenItem[] }
    | { kind: 'table', head: string[], rows: string[][] }
export interface ScreenGroup { heading: string, blocks: ScreenBlock[] }

const BLANK = /^[\s\u2800\u200B\u3164]*$/
const BOLD_LABEL = /^\*\*(.+?)\*\*\s*:?\s*(.*)$/
/** "Standing up from prone: costs half your speed" */
const LABEL = /^([\p{Lu}\d"][^:.!?*|]{0,38}):\s+(\S.*)$/u

function factsOf(text: string, labeled: boolean): string[] | undefined {
  const parts = text.split(/\s+·\s+/)
  if (parts.length > (labeled ? 1 : 2) && parts.every(p => p.length <= 46)) return parts
  const list = text.replace(/\.$/, '').split(/,\s+/)
  return labeled && list.length > 1 && list.every(p => p.length <= 24 && /^[\p{Lu}\d]/u.test(p)) ? list : undefined
}

function item(raw: string, step?: string): ScreenItem {
  const line = raw.trim().replace(/(^|\s)\*([^*\s][^*]*)\*(?=[\s.,;]|$)/g, '$1$2')
  const m = line.match(BOLD_LABEL) ?? line.match(LABEL)
  // The dot or colon was there to set the label apart; the tile does that now
  const label = m ? m[1]!.replace(/[.:]\s*$/, '') : ''
  const text = m ? m[2]! : line
  return { label, text, facts: factsOf(text, !!label), step }
}

// Numbered things are an order to go through: they stay a list
const kindOf = (i: ScreenItem) => (i.facts && !i.step ? 'rows' : i.label && !i.step ? 'tiles' : 'lines')
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())

/**
 * A section of the DM Screen as groups of tiles, pills and tables. It only
 * sorts what's written: every word of the DM's stays, in the same order.
 */
export function parseScreen(body: string): ScreenGroup[] {
  const groups: ScreenGroup[] = []
  const here = () => groups.at(-1) ?? (groups.push({ heading: '', blocks: [] }), groups[0]!)
  const lines = body.replace(/\r\n?/g, '\n').split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    if (BLANK.test(line)) continue
    const heading = line.match(/^\s*#{1,6}\s+(.+?)\s*#*\s*$/)
    if (heading) {
      groups.push({ heading: heading[1]!, blocks: [] })
      continue
    }
    if (/^\s*\|/.test(line)) {
      const table: string[][] = []
      let head: string[] = []
      for (; i < lines.length && /^\s*\|/.test(lines[i]!); i++) {
        if (/^[\s|:-]+$/.test(lines[i]!)) head = table.pop() ?? []
        else table.push(cells(lines[i]!.replace(/\\\s*\|/g, '\\/').replace(/\\(?=\s)/g, '/')))
      }
      i--
      here().blocks.push({ kind: 'table', head, rows: table })
      continue
    }
    const step = line.match(/^\s*(\d+)[.)]\s+(.*)$/)
    const text = step ? step[2]! : line.replace(/^\s*[-*•▸▪►–]\s+/, '')
    for (const part of text.split(/\s+·\s+(?=\*\*)/)) {
      const one = item(part, step?.[1])
      const kind = kindOf(one)
      const blocks = here().blocks
      const last = blocks.at(-1)
      if (last && last.kind === kind) last.items.push(one)
      else blocks.push({ kind, items: [one] } as ScreenBlock)
    }
  }
  return groups
}

/** Short enough to stand on the tile itself: "DC 15", "miss" */
export const fitsTile = (i: ScreenItem) => i.text.length <= 26

/** One color after another, so neighbours never look the same */
export const SCREEN_COLORS = ['#d9534f', '#3fa777', '#d19a2a', '#4f8fe0', '#2fa8b5', '#9575cd', '#e5704b', '#c05f8e']

const PICTURES: [RegExp, string][] = [
  [/opportunity|leaves your reach/i, 'mdi-shoe-print'], [/^nat\S* 20|crit/i, 'mdi-star-four-points'], [/^nat\S* 1\b|^miss/i, 'mdi-close-circle-outline'],
  [/two weapons|two-weapon|martial melee|^attacks?$/i, 'mdi-sword-cross'], [/ranged|\bbow|crossbow|sling|\bdart|javelin|loading/i, 'mdi-bow-arrow'], [/firearm|pistol|musket|cannon|ship weapon|gun/i, 'mdi-pistol'],
  [/simple melee|melee|weapon|sword|rapier|scimitar|dagger/i, 'mdi-sword'], [/^advantage/i, 'mdi-dice-multiple'], [/surprise/i, 'mdi-exclamation-thick'], [/initiative|turns? go|on a turn|round/i, 'mdi-rotate-right'],
  [/reaction/i, 'mdi-undo-variant'], [/bonus action/i, 'mdi-plus-circle-outline'], [/concentration/i, 'mdi-head-dots-horizontal-outline'], [/cast|spell|magic/i, 'mdi-auto-fix'], [/dash|^move|speed|\brun\b/i, 'mdi-run-fast'], [/disengage|withdraw|flee/i, 'mdi-exit-run'],
  [/dodge|flank|maneuver/i, 'mdi-swap-horizontal-bold'], [/^help|both|contest/i, 'mdi-handshake-outline'], [/hide|hidden|secret|stealth|faithful/i, 'mdi-eye-off-outline'], [/ready|trigger/i, 'mdi-timer-sand'], [/search|watch|passive|perception/i, 'mdi-eye-outline'],
  [/use an object|interaction|^use/i, 'mdi-hand-back-right-outline'], [/grapple/i, 'mdi-hand-back-left'], [/shove|^ram/i, 'mdi-hand-front-right'], [/cover|heavy armor|medium armor|light armor|armor|shield|brace/i, 'mdi-shield-half-full'],
  [/terrain|approach/i, 'mdi-terrain'], [/standing up|prone/i, 'mdi-human-handsdown'], [/dead|failures?|0 hp|killed|instant/i, 'mdi-skull'], [/success|stable|stabilize/i, 'mdi-heart-pulse'], [/damage/i, 'mdi-water-alert'],
  [/short rest/i, 'mdi-chair-rolling'], [/long rest|rests?$/i, 'mdi-campfire'], [/fire|burn/i, 'mdi-fire'], [/setting a dc|dc\b/i, 'mdi-target'], [/quick rules|don['’]?t/i, 'mdi-hand-back-left-outline'], [/group|\bcrew|party/i, 'mdi-account-group'],
  [/carry|^heavy|weigh/i, 'mdi-weight'], [/jump|leap/i, 'mdi-debug-step-over'], [/^fall/i, 'mdi-arrow-down-bold'], [/breath/i, 'mdi-weather-windy'], [/skill|proper/i, 'mdi-star-outline'], [/body/i, 'mdi-human'],
  [/money|prices?\b|coin|wealth/i, 'mdi-circle-multiple'], [/\bale\b|wine|drink|tavern/i, 'mdi-glass-mug-variant'], [/meal|cook|ration/i, 'mdi-silverware-fork-knife'], [/\binn\b|sleep|bed/i, 'mdi-bed'], [/cloth/i, 'mdi-tshirt-crew-outline'],
  [/potion|healing/i, 'mdi-bottle-tonic-outline'], [/tools?|repair|bosun/i, 'mdi-hammer-wrench'], [/torch|lantern/i, 'mdi-lightbulb-outline'], [/\bmasts?\b|\bships?\b|\bsail|naval|aboard|boarding|captain|\bmate\b|steer|wheel|rudder|ferry/i, 'mdi-sail-boat'],
  [/gods?|church|chapel|worship|pray/i, 'mdi-hands-pray'], [/\bcity|town|market|village/i, 'mdi-city-variant-outline'], [/tower|spire|castle|manor|keep/i, 'mdi-castle'], [/guard|law|licen|papers|embassy|wanted/i, 'mdi-gavel'],
  [/\btime|year|clock|before you/i, 'mdi-clock-outline'], [/^if /i, 'mdi-source-branch'], [/scene|order/i, 'mdi-movie-open-outline'], [/song|music|sing/i, 'mdi-music'], [/lore|belief|warning|code/i, 'mdi-script-text-outline'], [/exhaust/i, 'mdi-battery-low'], [/action/i, 'mdi-lightning-bolt'],
]
const slug = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '-')

/** A small picture for a heading or a label; null when nothing fits */
export function screenIcon(label: string): string | null {
  const key = slug(label)
  const ability = { strength: 'str', dexterity: 'dex', constitution: 'con', intelligence: 'int', wisdom: 'wis', charisma: 'cha' }[key]
  if (ability) return ABILITY_ICONS[ability as keyof typeof ABILITY_ICONS]
  return CHECK_ICONS[key] ?? CONDITIONS.find(c => c.key === key || c.name.toLowerCase() === label.toLowerCase())?.icon ?? sceneTone(label)?.icon ?? PICTURES.find(([re]) => re.test(label))?.[1] ?? null
}
