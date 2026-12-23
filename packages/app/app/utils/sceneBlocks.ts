/**
 * The headings the DM's scenes are built from, each with its own colour and
 * icon wherever the text shows. Typed by hand or added from the text toolbar.
 */
export interface SceneTone { key: string, color: string, icon: string, match: RegExp }

export const SCENE_TONES: SceneTone[] = [
  { key: 'read', color: '#d19a2a', icon: 'mdi-bullhorn-variant-outline', match: /^(?:read aloud|open with|say this|vorlesen)/i },
  { key: 'see', color: '#4f8fe0', icon: 'mdi-eye-outline', match: /^(?:what they see|first look|on arrival|was sie sehen)/i },
  { key: 'who', color: '#2fa8b5', icon: 'mdi-account-group-outline', match: /^(?:who(?:['’]s| is| knows)|wer )/i },
  { key: 'hidden', color: '#9575cd', icon: 'mdi-eye-off-outline', match: /^(?:hidden|secrets?|never said|dm only|verborgen|geheim)/i },
  { key: 'hooks', color: '#e5704b', icon: 'mdi-hook', match: /^(?:hooks?|aufhänger)/i },
  { key: 'if', color: '#b98a5e', icon: 'mdi-source-branch', match: /^(?:(?:only )?if |wenn |falls )/i },
  { key: 'dont', color: '#d9534f', icon: 'mdi-hand-back-left-outline', match: /^(?:don['’]?t|keep closed|not yet|nicht)/i },
  { key: 'ending', color: '#3fa777', icon: 'mdi-flag-checkered', match: /^(?:ending|ende)/i },
]
export const sceneTone = (heading: string): SceneTone | null => SCENE_TONES.find(t => t.match.test(heading.trim())) ?? null

/** Headings in entries (people, places, things): folded sections use these on top of the ones above */
export const ENTRY_TONES: SceneTone[] = [
  { key: 'look', color: '#2fa8b5', icon: 'mdi-account-eye-outline', match: /^(?:appearance|looks?|description|aussehen|beschreibung)/i },
  { key: 'self', color: '#c05f8e', icon: 'mdi-emoticon-outline', match: /^(?:personality|manner|behaviou?r|traits?|ideals?|bonds?|flaws?|voice|persönlichkeit|verhalten)/i },
  { key: 'want', color: '#e5704b', icon: 'mdi-target', match: /^(?:motivations?|goals?|wants?|the endgame|agenda|motiv|ziele?)/i },
  { key: 'know', color: '#4f8fe0', icon: 'mdi-head-lightbulb-outline', match: /^(?:what (?:they|he|she|it) (?:knows?|can)|knows|knowledge|was (?:sie|er) w)/i },
  { key: 'past', color: '#b98a5e', icon: 'mdi-book-clock-outline', match: /^(?:background|history|backstory|past|origin|hintergrund|geschichte)/i },
  { key: 'plot', color: '#d19a2a', icon: 'mdi-map-marker-path', match: /^(?:plot|role|relevance|story|to the party|hooks?|rolle)/i },
  { key: 'open', color: '#9575cd', icon: 'mdi-help-rhombus-outline', match: /^(?:open|questions?|offen)/i },
  { key: 'fight', color: '#d9534f', icon: 'mdi-sword-cross', match: /^(?:stats?|combat|abilities|actions?|attacks?|tactics|kampf)/i },
]
export const entryTone = (heading: string): SceneTone | null => sceneTone(heading) ?? ENTRY_TONES.find(t => t.match.test(heading.trim())) ?? null

/** One step of a roll ladder: what they learn or what happens at that number */
export interface LadderStep { label: string, min: number | null, max: number | null, text: string }

const STEP = /^(?:\*\*)?(fail(?:ure)?|nat(?:ural)?\s?(?:1|20)|(?:DC\s?)?\d{1,2}\+?|\d{1,2}\s*[-–]\s*\d{1,2})(?:\*\*)?\s*:(?:\*\*)?\s+(\S.*)$/i

/** "fail: ...", "15: ...", "3-4: ..." */
export function ladderStep(line: string): LadderStep | null {
  const m = line.trim().replace(/^[-*•]\s+/, '').match(STEP)
  if (!m) return null
  const label = m[1]!.replace(/\s*[-–]\s*/, '–')
  const range = label.match(/^(\d+)–(\d+)$/)
  if (range) return { label, min: Number(range[1]), max: Number(range[2]), text: m[2]! }
  const n = /^nat|^fail/i.test(label) ? null : Number(label.replace(/\D/g, ''))
  return { label, min: n, max: null, text: m[2]! }
}

/**
 * The step a roll lands on. With ranges (a d6 chart) it's the one it falls in;
 * otherwise the highest number it reaches, or "fail" below the first.
 */
export function stepForRoll(steps: LadderStep[], roll: number): number {
  if (steps.some(s => s.max !== null)) return steps.findIndex(s => s.min !== null && roll >= s.min && roll <= (s.max ?? s.min))
  let best = -1
  steps.forEach((s, i) => {
    if (s.min !== null && roll >= s.min && (best < 0 || s.min > steps[best]!.min!)) best = i
  })
  return best >= 0 ? best : steps.findIndex(s => /^fail/i.test(s.label))
}
