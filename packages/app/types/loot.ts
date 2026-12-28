import type { Purse } from './coins'

/** An item that matters to a quest, and who has it right now */
export interface QuestItem {
  item_id: number
  name: string
  image_url: string | null
  quest_id: number | null
  quest_name: string | null
  holders: { id: number, name: string, type: string }[]
}

/**
 * Things changing hands. No `from` = found just now, no `to` = put back where
 * it came from. Doing the answer backwards undoes it.
 */
export interface LootMove {
  from: number | null
  to: number | null
  items?: { item_id: number, quantity: number }[]
  coins?: Purse
  /** They keep theirs too: three bandits share one entry, so looting one leaves the others theirs */
  copy?: boolean
}

/** The same moves undone; what was copied just goes away again */
export const backwards = (moves: LootMove[]): LootMove[] =>
  [...moves].reverse().map(({ from, to, items, coins, copy }) => ({ from: to, to: copy ? null : from, items, coins }))

/** Coins shared out as evenly as they go; the odd ones go one each from the front */
export function splitCoins(purse: Purse, people: number): Purse[] {
  const shares: Purse[] = Array.from({ length: Math.max(0, people) }, () => ({}))
  let turn = 0
  for (const [code, amount] of Object.entries(purse)) {
    const n = Math.floor(amount)
    if (!shares.length || n <= 0) continue
    for (const s of shares) if (n >= people) s[code] = Math.floor(n / people)
    for (let left = n % people; left > 0; left--, turn++) {
      const s = shares[turn % people]!
      s[code] = (s[code] ?? 0) + 1
    }
  }
  return shares
}
