import { shallowReactive } from 'vue'

// The 5e conditions: one color each, used for the portrait frame, the tags and the
// OBS initiative display. Stored on a combatant as effects named after the condition.

export interface ConditionDef {
  key: string
  /** English name, also what's stored as the effect name */
  name: string
  icon: string
  color: string
  /** Short reminder of what it does */
  rule: string
  /** Not offered in the pickers (Customize page) */
  hidden?: boolean
}

export const DEFAULT_CONDITIONS: ConditionDef[] = [
  { key: 'blinded', name: 'Blinded', icon: 'mdi-eye-off', color: '#78909C', rule: 'Can\'t see. Attacks against it have advantage; its attacks have disadvantage.' },
  { key: 'charmed', name: 'Charmed', icon: 'mdi-heart-outline', color: '#EC407A', rule: 'Can\'t attack the charmer. The charmer has advantage on social checks with it.' },
  { key: 'deafened', name: 'Deafened', icon: 'mdi-ear-hearing-off', color: '#8D6E63', rule: 'Can\'t hear. Fails checks that need hearing.' },
  { key: 'exhaustion', name: 'Exhaustion', icon: 'mdi-battery-low', color: '#6D4C41', rule: 'Each level adds penalties (disadvantage on checks, half speed, and worse). Note the level in the timer note.' },
  { key: 'frightened', name: 'Frightened', icon: 'mdi-emoticon-cry-outline', color: '#8E24AA', rule: 'Disadvantage on checks and attacks while it can see the source. Can\'t move closer to it.' },
  { key: 'grappled', name: 'Grappled', icon: 'mdi-hand-back-left', color: '#FB8C00', rule: 'Speed 0. Ends if the grappler is incapacitated or it\'s pulled away.' },
  { key: 'incapacitated', name: 'Incapacitated', icon: 'mdi-sleep', color: '#3949AB', rule: 'No actions, bonus actions or reactions.' },
  { key: 'invisible', name: 'Invisible', icon: 'mdi-ghost-outline', color: '#90CAF9', rule: 'Can\'t be seen. Its attacks have advantage; attacks against it have disadvantage.' },
  { key: 'paralyzed', name: 'Paralyzed', icon: 'mdi-lightning-bolt', color: '#FDD835', rule: 'Incapacitated, can\'t move or speak. Fails Str and Dex saves. Attacks have advantage; hits within 5 ft are crits.' },
  { key: 'petrified', name: 'Petrified', icon: 'mdi-diamond-stone', color: '#9E9E9E', rule: 'Turned to stone. Incapacitated, resists all damage, fails Str and Dex saves.' },
  { key: 'poisoned', name: 'Poisoned', icon: 'mdi-bottle-tonic-skull', color: '#43A047', rule: 'Disadvantage on attacks and ability checks.' },
  { key: 'prone', name: 'Prone', icon: 'mdi-human-handsdown', color: '#A1887F', rule: 'Crawls (half movement to stand). Its attacks have disadvantage. Attacks within 5 ft have advantage, farther ones disadvantage.' },
  { key: 'restrained', name: 'Restrained', icon: 'mdi-link-variant', color: '#F4511E', rule: 'Speed 0. Attacks against it have advantage; its attacks have disadvantage. Disadvantage on Dex saves.' },
  { key: 'stunned', name: 'Stunned', icon: 'mdi-star-four-points', color: '#FFB300', rule: 'Incapacitated, can\'t move. Fails Str and Dex saves. Attacks against it have advantage.' },
  { key: 'unconscious', name: 'Unconscious', icon: 'mdi-bed', color: '#E53935', rule: 'Incapacitated and prone, drops what it holds. Fails Str and Dex saves. Hits within 5 ft are crits.' },
]

/** The conditions in use: these plus the DM's own, with their names and colors (see looks.ts) */
export const CONDITIONS: ConditionDef[] = shallowReactive([...DEFAULT_CONDITIONS])

/** Several at once: the one that changes the fight most comes first, wherever they show */
const WORST_FIRST = ['unconscious', 'petrified', 'paralyzed', 'stunned', 'incapacitated', 'restrained', 'grappled', 'blinded', 'frightened', 'poisoned', 'charmed', 'prone', 'exhaustion', 'deafened', 'invisible']
/** The DM's own conditions sit in the middle */
export const conditionRank = (key: string) => (WORST_FIRST.indexOf(key) + 1) || 8.5

/** Black or white, whichever reads on this color */
export function inkOn(color: string): string {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255) as [number, number, number]
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.55 ? '#111' : '#fff'
}

/** Concentration has its own look (a dashed ring), not a condition color */
export const CONCENTRATION_COLOR = '#B39DDB'
/** Effects that aren't a condition */
export const EFFECT_COLOR = '#26A69A'

// Older encounters stored conditions under their translated names (e.g. "Liegend").
const ALIASES: Record<string, string> = {
  liegend: 'prone', gepackt: 'grappled', festgesetzt: 'restrained', vergiftet: 'poisoned', verängstigt: 'frightened',
  bezaubert: 'charmed', blind: 'blinded', geblendet: 'blinded', taub: 'deafened', unsichtbar: 'invisible',
  kampfunfähig: 'incapacitated', betäubt: 'stunned', gelähmt: 'paralyzed', bewusstlos: 'unconscious', versteinert: 'petrified', erschöpfung: 'exhaustion',
}

export function conditionFor(effectName: string): ConditionDef | null {
  const n = effectName.trim().toLowerCase()
  return CONDITIONS.find(c => c.key === n || c.name.toLowerCase() === n) ?? CONDITIONS.find(c => c.key === ALIASES[n]) ?? null
}

/** True for the old "Concentrating" condition toggle */
export function isConcentrationEffect(effectName: string): boolean {
  return /^(concentrating|konzentration|konzentriert)$/i.test(effectName.trim())
}
