import type { CombatResources } from './encounter'

// What a class brings by the book (5e), so slots and uses are filled in before
// anyone types them. Homebrew classes start empty; everything can be changed by hand.

const FULL: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
]
const FULL_CASTERS = ['bard', 'cleric', 'druid', 'sorcerer', 'wizard']
const HALF_CASTERS = ['paladin', 'ranger']

/** Pact Magic: how many slots, and at which spell level */
function pact(level: number): { max: number, spellLevel: number } {
  return { max: level >= 17 ? 4 : level >= 11 ? 3 : level >= 2 ? 2 : 1, spellLevel: Math.min(5, Math.ceil(level / 2)) }
}

export function classResources(classes: Array<{ name: string, level: number | null }>): CombatResources {
  const out: CombatResources = { slots: {}, uses: {} }
  const use = (name: string, max: number) => {
    if (max > 0) out.uses[name] = { max, used: 0 }
  }
  let caster = 0
  const casters = classes.filter(c => [...FULL_CASTERS, ...HALF_CASTERS].includes(c.name.trim().toLowerCase()))
  for (const c of classes) {
    const name = c.name.trim().toLowerCase()
    const lvl = Math.min(20, Math.max(0, Math.floor(c.level ?? 0)))
    if (!lvl) continue
    if (FULL_CASTERS.includes(name)) caster += lvl
    // On their own, half casters round up from level 2; mixed with others they round down
    if (HALF_CASTERS.includes(name)) caster += lvl < 2 ? 0 : casters.length > 1 ? Math.floor(lvl / 2) : Math.ceil(lvl / 2)
    if (name === 'warlock') {
      const p = pact(lvl)
      use(`Pact slots (level ${p.spellLevel})`, p.max)
    }
    if (name === 'druid' && lvl >= 2) use('Wild Shape', 2)
    if (name === 'monk' && lvl >= 2) use('Ki', lvl)
    if (name === 'sorcerer' && lvl >= 2) use('Sorcery Points', lvl)
    if (name === 'fighter' && lvl >= 2) use('Action Surge', lvl >= 17 ? 2 : 1)
    if (name === 'barbarian') use('Rage', lvl >= 17 ? 6 : lvl >= 12 ? 5 : lvl >= 6 ? 4 : lvl >= 3 ? 3 : 2)
  }
  const row = caster ? FULL[Math.min(20, caster) - 1]! : []
  row.forEach((max, i) => {
    out.slots[String(i + 1)] = { max, used: 0 }
  })
  return out
}

/** A saved or typed resource list made safe */
export function cleanResources(value: unknown): CombatResources | null {
  if (!value || typeof value !== 'object') return null
  const read = (list: unknown, okKey: (k: string) => boolean) => {
    const out: Record<string, { max: number, used: number }> = {}
    if (!list || typeof list !== 'object') return out
    for (const [k, v] of Object.entries(list as Record<string, { max?: unknown, used?: unknown }>).slice(0, 60)) {
      const max = Math.min(99, Math.max(0, Math.round(Number(v?.max))))
      const used = Math.round(Number(v?.used ?? 0))
      if (!okKey(k) || !Number.isFinite(max) || max < 1) continue
      out[k] = { max, used: Math.min(max, Math.max(0, Number.isFinite(used) ? used : 0)) }
    }
    return out
  }
  const v = value as { slots?: unknown, uses?: unknown }
  return { slots: read(v.slots, k => /^[1-9]$/.test(k)), uses: read(v.uses, k => k.trim().length > 0 && k.length <= 60) }
}

/**
 * What a short rest gives back by the book (2024): some all at once, some one at
 * a time. Uses with a name of their own can still be picked by hand.
 */
export function shortRestBack(name: string, r: { max: number, used: number }): number {
  if (/pact|\bki\b|focus points|action surge/i.test(name)) return r.used
  if (/wild shape|\brage|second wind|channel divinity/i.test(name)) return Math.min(1, r.used)
  return 0
}
