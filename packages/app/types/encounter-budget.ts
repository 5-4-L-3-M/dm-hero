// How hard a fight is for the party, by the 5.5e rules: XP per character, by level.

const BUDGET: Array<[number, number, number]> = [
  [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100],
  [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
  [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800],
  [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000],
]

export const DANGERS = ['easy', 'low', 'moderate', 'high', 'brutal'] as const
export type Danger = (typeof DANGERS)[number]

/** What the party can take: XP for a low, moderate and high fight. Null when no level is filled in. */
export function partyBudget(levels: Array<number | null>): [number, number, number] | null {
  const known = levels.filter((l): l is number => !!l && l > 0)
  if (!known.length) return null
  // Someone without a level counts as the lowest known one
  const all = levels.map(l => (l && l > 0 ? l : Math.min(...known)))
  return all.reduce<[number, number, number]>((sum, l) => {
    const b = BUDGET[Math.min(20, Math.floor(l)) - 1]!
    return [sum[0] + b[0], sum[1] + b[1], sum[2] + b[2]]
  }, [0, 0, 0])
}

export function dangerOf(xp: number, budget: [number, number, number] | null): Danger | null {
  if (!budget || xp <= 0) return null
  if (xp > budget[2]) return 'brutal'
  if (xp > budget[1]) return 'high'
  if (xp > budget[0]) return 'moderate'
  return xp * 2 > budget[0] ? 'low' : 'easy'
}

const CR_XP: Record<string, number> = {
  '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900,
  '9': 5000, '10': 5900, '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000,
  '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000, '24': 62000, '25': 75000, '26': 90000, '27': 105000,
  '28': 120000, '29': 135000, '30': 155000,
}

/** A creature's XP: as written, else from its CR. Null when it has neither. */
export function xpOf(block: { xp?: number | null, cr?: string | number | null } | null): number | null {
  if (!block) return null
  if (typeof block.xp === 'number') return block.xp
  return block.cr == null ? null : CR_XP[String(block.cr).trim()] ?? null
}
