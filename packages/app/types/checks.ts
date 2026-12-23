// "Which roll is this?": every ability check with a plain "use it when" line,
// so it isn't always Perception. The DM can rewrite any of them.

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const
export type Ability = typeof ABILITIES[number]

export interface CheckGuide {
  key: string
  name: string
  ability: Ability
  when: string
  examples: string
}

/** Same colours for an ability wherever it shows */
export const ABILITY_COLORS: Record<Ability, string> = {
  str: '#d9534f', dex: '#3fa777', con: '#d19a2a', int: '#4f8fe0', wis: '#2fa8b5', cha: '#b07cd8',
}

export const DEFAULT_CHECKS: CheckGuide[] = [
  { key: 'athletics', name: 'Athletics', ability: 'str', when: 'Climbing, jumping, swimming, or wrestling something', examples: 'Swim against a current. Hold onto someone going over the rail. Climb a wet wall.' },
  { key: 'strength', name: 'Strength', ability: 'str', when: 'Raw force, no technique', examples: 'Break down a door. Lift a beam. Push a cart out of the mud.' },
  { key: 'acrobatics', name: 'Acrobatics', ability: 'dex', when: 'Keeping balance or landing well', examples: 'Cross a rope. Stay up on a rolling deck. Slip out of a grapple.' },
  { key: 'sleight-of-hand', name: 'Sleight of Hand', ability: 'dex', when: 'Quick fingers nobody should notice', examples: 'Lift a key. Palm a card. Plant something in a pocket.' },
  { key: 'stealth', name: 'Stealth', ability: 'dex', when: 'Not being seen or heard', examples: 'Tail someone. Sneak past a guard. Hide in a crowd.' },
  { key: 'tools', name: 'Tools', ability: 'dex', when: 'The right tool in trained hands', examples: 'Pick a lock. Disarm a trap. Add proficiency only with that tool.' },
  { key: 'constitution', name: 'Constitution', ability: 'con', when: 'Lasting longer than the body wants to', examples: 'Hold your breath. March all night. Win a drinking contest.' },
  { key: 'arcana', name: 'Arcana', ability: 'int', when: 'Knowing about magic', examples: 'Name a spell in the air. Read a rune. Know what a ritual needs.' },
  { key: 'history', name: 'History', ability: 'int', when: 'Remembering what happened, or who mattered', examples: 'Know a crest. Date a ruin. Place an old song.' },
  { key: 'investigation', name: 'Investigation', ability: 'int', when: 'Working it out from the clues', examples: 'Search a desk on purpose. Find how a door opens. Spot a forged letter.' },
  { key: 'nature', name: 'Nature', ability: 'int', when: 'Knowing plants, animals, weather and land', examples: 'Name a flower. Know why a field failed. Guess what the sky will do.' },
  { key: 'religion', name: 'Religion', ability: 'int', when: 'Knowing gods, rites and symbols', examples: 'Recognize a hidden shrine. Know a burial rite. Hear a hymn inside a folk tune.' },
  { key: 'animal-handling', name: 'Animal Handling', ability: 'wis', when: 'Calming or guiding an animal', examples: 'Settle a horse. Keep a guard dog quiet. Tell if a beast is about to bite.' },
  { key: 'insight', name: 'Insight', ability: 'wis', when: 'Reading a person', examples: 'Catch a lie. See that someone is scared. Guess what they want.' },
  { key: 'medicine', name: 'Medicine', ability: 'wis', when: 'Bodies: what is wrong, what killed them', examples: 'Stop someone dying. Name a poison by its signs. Tell how old a wound is.' },
  { key: 'perception', name: 'Perception', ability: 'wis', when: 'Noticing with the senses, without looking for it', examples: 'Hear steps behind you. Smell smoke. See movement in the trees.' },
  { key: 'survival', name: 'Survival', ability: 'wis', when: 'Getting by outdoors', examples: 'Follow tracks. Find food. Not get lost.' },
  { key: 'deception', name: 'Deception', ability: 'cha', when: 'Making them believe something false', examples: 'Give a fake name. Bluff past a guard. Keep a straight face.' },
  { key: 'intimidation', name: 'Intimidation', ability: 'cha', when: 'Getting it with a threat', examples: 'Loom over someone. Name what will happen. Strength works too if it is physical.' },
  { key: 'performance', name: 'Performance', ability: 'cha', when: 'Holding a crowd', examples: 'Play a tavern. Tell a story. Act a part on stage.' },
  { key: 'persuasion', name: 'Persuasion', ability: 'cha', when: 'Honest words: asking, bargaining, comforting', examples: 'Haggle a price. Ask a favor. Talk someone down.' },
]

/** Other words players use for it; only the search reads these */
const ALSO: Record<string, string> = {
  'athletics': 'grapple shove run tackle throw drag pull chase leap',
  'strength': 'bash smash force bend carry kick',
  'acrobatics': 'jump tumble roll flip dodge swing land balance fall dance',
  'sleight-of-hand': 'steal pickpocket swipe juggle trick swap hide object',
  'stealth': 'hide quiet creep follow ambush shadow',
  'tools': 'unlock thieves craft repair forge brew disguise kit',
  'constitution': 'drink endure poison resist stay awake cold heat run',
  'arcana': 'magic spell identify wizard enchantment portal ward scroll',
  'history': 'remember legend king war old noble family',
  'investigation': 'look clue search deduce examine figure out loot read trap secret door',
  'nature': 'plant animal herb weather forage',
  'religion': 'god pray temple holy undead cult symbol',
  'animal-handling': 'pet ride dog horse tame calm',
  'insight': 'lying truth trust feeling motive mood read',
  'medicine': 'heal bandage stabilize sick wound body corpse poison',
  'perception': 'see look listen hear notice spot watch smell',
  'survival': 'track hunt camp forage navigate weather food',
  'deception': 'lie bluff disguise trick fake pretend',
  'intimidation': 'threaten scare bully interrogate yell',
  'performance': 'sing play dance act music joke entertain',
  'persuasion': 'convince ask beg haggle charm flirt negotiate friend talk calm',
}

const FILLER = new Set(['a', 'an', 'the', 'to', 'at', 'on', 'in', 'of', 'it', 'if', 'is', 'my', 'i', 'he', 'she', 'they', 'them', 'him', 'her', 'their', 'and', 'or', 'with', 'for', 'some', 'someone', 'something', 'want', 'wants', 'try', 'tries'])
const stem = (w: string) => (w.length > 4 ? w.replace(/(?:ing|ed|es|s)$/, '') : w).replace(/(.)\1$/, '$1').replace(/e$/, '')
const words = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter(w => w && !FILLER.has(w)).map(stem)

/** How well a check fits what someone is doing ("climb the wall"): 0 = not at all */
export function checkScore(query: string, c: CheckGuide): number {
  const asked = words(query)
  const name = words(`${c.name} ${c.ability}`)
  const said = words(`${c.when} ${c.examples}`)
  const also = words(ALSO[c.key] ?? '')
  // While typing, the last word may be half done
  const has = (list: string[], w: string) => list.some(x => x === w || (w.length >= 3 && x.startsWith(w)))
  return asked.reduce((n, w) => n + (has(name, w) ? 4 : has(said, w) ? 2 : has(also, w) ? 2 : 0), 0)
}

export type CheckEdits = Record<string, { when?: string, examples?: string }>

export function cleanCheckEdits(value: unknown): CheckEdits {
  const out: CheckEdits = {}
  if (!value || typeof value !== 'object') return out
  for (const c of DEFAULT_CHECKS) {
    const e = (value as CheckEdits)[c.key]
    if (!e) continue
    const kept: CheckEdits[string] = {}
    for (const k of ['when', 'examples'] as const) {
      const text = typeof e[k] === 'string' ? e[k].trim().slice(0, 400) : ''
      if (text && text !== c[k]) kept[k] = text
    }
    if (Object.keys(kept).length) out[c.key] = kept
  }
  return out
}

export interface Ruling {
  id: number
  title: string
  body: string
  session_number: number | null
  updated_at: string
}
