import { shallowReactive } from 'vue'
import { CONDITIONS, DEFAULT_CONDITIONS, type ConditionDef } from './combat-conditions'
import { NPC_TYPES } from './npc'
import { SKIES } from './skies'

/**
 * What the DM can name, color, hide and add to on the Customize page: kinds of
 * weather, times of day, NPC types, conditions, and the color of each kind of
 * entry. One table for the whole app; every screen and the OBS pages read it.
 */
export const LOOK_GROUPS = ['weather', 'times', 'npcTypes', 'conditions', 'kinds'] as const
export type LookGroup = typeof LOOK_GROUPS[number]

export interface Look {
  key: string
  /** The DM's own name; empty = the app's word for it */
  name?: string
  icon: string
  color: string
  /** Weather and times: which little sky is drawn */
  sky?: string
  /** Conditions: what it does */
  rule?: string
  /** Not offered in menus; things that already have it still show it */
  hidden?: boolean
  /** Added by the DM */
  own?: boolean
}
export type LookChange = Partial<Look> & { key: string }
export type Spacing = 'snug' | 'normal' | 'roomy'
export interface Custom extends Partial<Record<LookGroup, LookChange[]>> {
  spacing?: Spacing
  /** Size of everything in the desktop app, 1 = normal */
  zoom?: number
}

const sky = (key: string, icon: string, color: string): Look => ({ key, icon, color, sky: key })
const NPC_COLOR = '#9575cd'
const NPC_ICONS: Record<string, string> = {
  ally: 'mdi-account-check', enemy: 'mdi-account-alert', neutral: 'mdi-account', questgiver: 'mdi-script-text', merchant: 'mdi-storefront',
  guard: 'mdi-shield-account', noble: 'mdi-crown', commoner: 'mdi-account', villain: 'mdi-account-cancel', mentor: 'mdi-school',
  companion: 'mdi-account-multiple', informant: 'mdi-ear-hearing', innkeeper: 'mdi-glass-mug-variant', rival: 'mdi-sword-cross', servant: 'mdi-broom',
  slave: 'mdi-handcuffs', ruler: 'mdi-crown', steward: 'mdi-key-variant', spy: 'mdi-incognito', healer: 'mdi-medical-bag',
  scholar: 'mdi-book-open-variant', craftsman: 'mdi-hammer-wrench', priest: 'mdi-cross', soldier: 'mdi-sword', thief: 'mdi-domino-mask',
  bard: 'mdi-music', farmer: 'mdi-sprout', hunter: 'mdi-bow-arrow', mage: 'mdi-wizard-hat', knight: 'mdi-shield-sword',
  assassin: 'mdi-knife-military', smuggler: 'mdi-sack', deity: 'mdi-creation',
}

export const DEFAULT_LOOKS: Record<LookGroup, Look[]> = {
  weather: [
    sky('sunny', 'mdi-weather-sunny', '#f0c93a'), sky('partlyCloudy', 'mdi-weather-partly-cloudy', '#8fb7d9'), sky('cloudy', 'mdi-weather-cloudy', '#8b98a5'),
    sky('rain', 'mdi-weather-rainy', '#4f8fe0'), sky('heavyRain', 'mdi-weather-pouring', '#3768b0'), sky('thunderstorm', 'mdi-weather-lightning-rainy', '#7a5cc0'),
    sky('snow', 'mdi-weather-snowy', '#9fd3e8'), sky('heavySnow', 'mdi-weather-snowy-heavy', '#74b5d4'), sky('fog', 'mdi-weather-fog', '#9aa3a8'),
    sky('windy', 'mdi-weather-windy', '#4db6ac'), sky('hail', 'mdi-weather-hail', '#6d9fb8'),
  ],
  times: [
    sky('dawn', 'mdi-weather-sunset-up', '#e79a7c'), sky('morning', 'mdi-white-balance-sunny', '#e9b949'), sky('midday', 'mdi-weather-sunny', '#f0c93a'),
    sky('afternoon', 'mdi-sun-angle-outline', '#e8973f'), sky('dusk', 'mdi-weather-sunset-down', '#9a6bb5'), sky('night', 'mdi-weather-night', '#4a62a8'),
  ],
  npcTypes: NPC_TYPES.map(key => ({ key, icon: NPC_ICONS[key]!, color: NPC_COLOR })),
  conditions: DEFAULT_CONDITIONS,
  kinds: [
    { key: 'npc', icon: 'mdi-account', color: '#2fa8b5' }, { key: 'player', icon: 'mdi-account-star', color: '#4f8fe0' },
    { key: 'location', icon: 'mdi-map-marker', color: '#3fa777' }, { key: 'item', icon: 'mdi-sword', color: '#d19a2a' },
    { key: 'faction', icon: 'mdi-shield', color: '#e5704b' }, { key: 'lore', icon: 'mdi-book-open-variant', color: NPC_COLOR },
    { key: 'quest', icon: 'mdi-script-text', color: '#c05f8e' },
  ],
}
/** Pictures for something new in a group */
export const NEW_LOOK: Record<LookGroup, Omit<Look, 'key'>> = {
  weather: { icon: 'mdi-weather-cloudy', color: '#7a5cc0', sky: 'magicStorm' },
  times: { icon: 'mdi-weather-night', color: '#7a5cc0', sky: 'eclipse' },
  npcTypes: { icon: 'mdi-account', color: NPC_COLOR },
  conditions: { icon: 'mdi-star-four-points', color: '#7a5cc0', rule: '' },
  kinds: { icon: 'mdi-circle', color: '#8a94a0' },
}
/** Ready-made extras, one click to add */
export const IDEAS: Partial<Record<LookGroup, Look[]>> = {
  weather: [
    { key: 'ash', icon: 'mdi-weather-dust', color: '#a08b76', sky: 'ash' }, { key: 'sandstorm', icon: 'mdi-weather-dust', color: '#c79a4e', sky: 'sandstorm' },
    { key: 'aurora', icon: 'mdi-weather-night', color: '#3f8f83', sky: 'aurora' }, { key: 'magicStorm', icon: 'mdi-weather-lightning', color: '#8a55c7', sky: 'magicStorm' },
    { key: 'bloodMoon', icon: 'mdi-moon-full', color: '#a03a3a', sky: 'bloodMoon' }, { key: 'eclipse', icon: 'mdi-moon-new', color: '#6b6485', sky: 'eclipse' },
  ],
}

/** What's in use right now. Changed in place, so everything drawn from it follows. */
export const LOOKS: Record<LookGroup, Look[]> = {
  weather: shallowReactive([...DEFAULT_LOOKS.weather]),
  times: shallowReactive([...DEFAULT_LOOKS.times]),
  npcTypes: shallowReactive([...DEFAULT_LOOKS.npcTypes]),
  conditions: CONDITIONS as Look[],
  kinds: shallowReactive([...DEFAULT_LOOKS.kinds]),
}
export const lookFor = (group: LookGroup, key: unknown): Look | null => LOOKS[group].find(l => l.key === key) ?? null

const MAX_LOOKS = 80
const text = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** One saved group, made safe: known fields only, no doubles. Order is kept. */
export function cleanLooks(group: LookGroup, value: unknown): LookChange[] {
  const out: LookChange[] = []
  const known = new Set(DEFAULT_LOOKS[group].map(l => l.key))
  for (const raw of Array.isArray(value) ? value : []) {
    const l = (raw ?? {}) as Partial<Look>
    const key = text(l.key, 40)
    const own = !known.has(key)
    const name = text(l.name, 32)
    if (!key || (own && (!name || group === 'kinds')) || out.some(o => o.key === key) || out.length >= MAX_LOOKS) continue
    const look: LookChange = { key }
    if (name) look.name = name
    if (/^#[0-9a-f]{6}$/i.test(String(l.color))) look.color = l.color
    if (/^mdi-[a-z0-9-]{1,50}$/.test(String(l.icon))) look.icon = l.icon
    if (SKIES.includes(String(l.sky))) look.sky = l.sky
    if (group === 'conditions' && typeof l.rule === 'string') look.rule = l.rule.trim().slice(0, 400)
    if (l.hidden === true) look.hidden = true
    if (own) look.own = true
    out.push(look)
  }
  return out
}

export function cleanCustom(value: unknown): Custom {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  const out: Custom = {}
  for (const g of LOOK_GROUPS) if (Array.isArray(v[g])) out[g] = cleanLooks(g, v[g])
  if (v.spacing === 'snug' || v.spacing === 'roomy') out.spacing = v.spacing
  const zoom = Number(v.zoom)
  if (zoom >= 0.7 && zoom <= 1.6 && zoom !== 1) out.zoom = Math.round(zoom * 100) / 100
  return out
}

/** The app's own list with the DM's changes on top; anything new in the app joins at the end */
export function mergeLooks(group: LookGroup, saved: LookChange[] | undefined): Look[] {
  if (!saved) return [...DEFAULT_LOOKS[group]]
  const base = new Map(DEFAULT_LOOKS[group].map(l => [l.key, l]))
  const out = saved.map(s => ({ ...NEW_LOOK[group], ...base.get(s.key), ...s }))
  const listed = new Set(saved.map(s => s.key))
  return [...out, ...DEFAULT_LOOKS[group].filter(l => !listed.has(l.key))]
}

/** What to save: only where a look differs from the app's own; null = nothing does */
export function changedLooks(group: LookGroup, looks: Look[]): LookChange[] | null {
  const base = DEFAULT_LOOKS[group]
  const out = looks.map((l) => {
    const b = base.find(d => d.key === l.key)
    if (!b) return { ...l, own: true }
    const diff: LookChange = { key: l.key }
    for (const f of ['name', 'icon', 'color', 'sky', 'rule', 'hidden'] as const) if (l[f] && l[f] !== b[f]) Object.assign(diff, { [f]: l[f] })
    return diff
  })
  const same = out.length === base.length && out.every((l, i) => l.key === base[i]!.key && Object.keys(l).length === 1)
  return same ? null : out
}

export function applyCustom(custom: Custom) {
  for (const g of LOOK_GROUPS) LOOKS[g].splice(0, LOOKS[g].length, ...mergeLooks(g, custom[g]))
}

/** A key for something new: from its name, never one that's taken */
export function newKey(group: LookGroup, name: string): string {
  const base = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 30) || 'own'
  let key = base
  for (let i = 2; LOOKS[group].some(l => l.key === key); i++) key = `${base}-${i}`
  return key
}

export type { ConditionDef }
