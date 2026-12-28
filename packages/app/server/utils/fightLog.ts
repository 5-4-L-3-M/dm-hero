/** The fight log the way the stream shows it: one entry for each attack or spell, however many lines it took */
export interface LogLine { id: string, round: number, actor: string, text: string, kind: string }
export interface Fighter { name: string, image: string | null, side: string | null, number: number | null, face?: string }
export type Outcome = 'crit' | 'hit' | 'heal' | 'miss' | 'saved' | 'condition' | 'none'
export interface FightTarget { who: Fighter, outcome: Outcome, amount: number | null, conditions: string[] }
export interface FightAction { id: string, round: number, by: Fighter, what: string, spell: boolean, to: FightTarget[] }

const plain = (name: string): Fighter => ({ name, image: null, side: null, number: null })

/**
 * Newest first. Lines are "Club → Alfonzo", then "→ Alfonzo: Hit" and "→ Alfonzo: 3 bludgeoning damage".
 * A result belongs to the last thing its actor did, so a reaction in between doesn't split it.
 */
export function joinLog(lines: LogLine[], fighters: Map<string, Fighter>, amounts = true): FightAction[] {
  // The longest name first: "Guard" must not catch "Guard Captain: 5"
  const names = [...fighters.keys()].sort((a, b) => b.length - a.length)
  const who = (name: string) => fighters.get(name) ?? plain(name)
  const actions: FightAction[] = []
  const latest = new Map<string, FightAction>()
  // By the name in the log: a player is shown by first name only
  const nameOf = new Map<FightTarget, string>()
  const target = (name: string): FightTarget => {
    const t: FightTarget = { who: who(name), outcome: 'none', amount: null, conditions: [] }
    nameOf.set(t, name)
    return t
  }
  const begin = (l: LogLine, what: string, spell: boolean, to: string[]) => {
    const action: FightAction = { id: l.id, round: l.round, by: who(l.actor), what, spell, to: to.map(target) }
    actions.push(action)
    latest.set(l.actor, action)
    return action
  }
  for (const l of lines) {
    if (!l.text.startsWith('→ ')) {
      const [what, targets = ''] = l.text.replace(/ \(lvl \d+\)$/, '').split(' → ') as [string, string?]
      begin(l, what, l.kind === 'spell', splitNames(targets, names))
      continue
    }
    const rest = l.text.slice(2)
    const name = names.find(n => rest.startsWith(`${n}: `)) ?? rest.slice(0, Math.max(0, rest.indexOf(': ')))
    const result = rest.slice(name.length + 2)
    const action = latest.get(l.actor) ?? begin(l, '', false, [])
    let on = action.to.find(t => nameOf.get(t) === name)
    if (!on) action.to.push(on = target(name))
    if (l.kind === 'damage' || l.kind === 'heal') {
      if (l.kind === 'heal') on.outcome = 'heal'
      else if (on.outcome !== 'crit') on.outcome = 'hit'
      if (amounts) on.amount = (on.amount ?? 0) + (Number(result.match(/\d+/)?.[0]) || 0)
    }
    else if (l.kind === 'miss') on.outcome = / save /.test(result) ? 'saved' : 'miss'
    else if (l.kind === 'hit') on.outcome = /^[ck]rit/i.test(result) ? 'crit' : 'hit'
    else if (l.kind === 'condition') {
      on.conditions.push(result)
      if (on.outcome === 'none') on.outcome = 'condition'
    }
  }
  return actions.reverse()
}

/** "Bram, Sir Odo, the Old" is two people when one of them is called that */
function splitNames(text: string, names: string[]): string[] {
  const out: string[] = []
  let rest = text
  while (rest) {
    const name = names.find(n => rest === n || rest.startsWith(`${n}, `)) ?? rest.split(', ')[0]!
    out.push(name)
    rest = rest.slice(name.length + 2)
  }
  return out
}

const LOOKS: [RegExp, string][] = [
  [/unarmed|punch|fist|slam|flurry/i, 'fist'], [/bite|fang/i, 'fangs'], [/claw|talon|rend/i, 'claws'], [/tentacle/i, 'tentacle-strike'],
  [/great ?axe|battle ?axe|\baxe/i, 'battle-axe'], [/great ?sword|long ?sword|broad ?sword|\bsword|blade/i, 'broadsword'], [/rapier|scimitar/i, 'crossed-swords'], [/dagger|knife|dart/i, 'plain-dagger'],
  [/crossbow/i, 'crossbow'], [/\bbow|shortbow|longbow|arrow/i, 'high-shot'], [/club/i, 'wood-club'], [/mace|morning ?star|flail/i, 'flanged-mace'], [/hammer|maul/i, 'warhammer'], [/staff/i, 'wizard-staff'],
  [/spear|javelin|pike|lance|trident|halberd|glaive/i, 'spears'], [/pistol|musket|\bgun|cannon/i, 'pistol-gun'], [/shield/i, 'shield'],
  [/heal|cure|lay on hands|aid\b|restor/i, 'healing'], [/sacred|radiant|sun|guiding|smite|divine|spirit guard/i, 'sunbeams'], [/fire ?ball/i, 'fireball'], [/fire|flame|burn|scorch|hellish/i, 'flame'],
  [/frost|ice|cold|snow/i, 'snowflake-2'], [/lightning|shock|thunder|storm/i, 'lightning-storm'], [/poison|venom/i, 'poison-bottle'], [/acid/i, 'acid'], [/light\b/i, 'candle-light'],
  [/necro|death|wither|chill|toll/i, 'death-skull'], [/mind|psychic|whisper|mock|command|charm|sleep/i, 'brain'], [/web/i, 'spider-web'], [/potion/i, 'health-potion'], [/dodge|dash|disengage/i, 'dodging'],
]
/** A drawing for what was used; the name of the thing says the rest */
export function actionIcon(what: string, spell: boolean, has: (name: string) => boolean): string {
  const own = what.toLowerCase().replace(/[^a-z]+/g, '-')
  const found = LOOKS.find(([re, icon]) => re.test(what) && has(icon))?.[1]
  return found ?? (has(own) ? own : spell ? 'sparkles' : 'crossed-swords')
}

const CREATURES: [RegExp, string][] = [
  [/undead/i, 'death-skull'], [/beast/i, 'wolf-head'], [/dragon/i, 'dragon-head'], [/fiend|demon|devil/i, 'daemon-skull'], [/aberration/i, 'tentacles-skull'],
  [/construct/i, 'golem-head'], [/elemental/i, 'fire-silhouette'], [/giant/i, 'ogre'], [/monstrosity/i, 'minotaur'], [/ooze/i, 'slime'], [/plant/i, 'tree-face'], [/fey/i, 'fairy'], [/celestial/i, 'angel-outfit'],
]
/** Someone without a picture: what kind of creature it is, a hood for people */
export const creatureIcon = (kind: unknown) => CREATURES.find(([re]) => re.test(String(kind ?? '')))?.[1] ?? 'cowled'
