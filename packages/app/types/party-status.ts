/** A PC's HP and conditions between fights (Party card, party strip overlay) */
export interface PartyStatusEntry {
  id: number
  name: string
  image_url: string | null
  /** From the player sheet; null = not filled in */
  max_hp: number | null
  current_hp: number | null
  temp_hp: number
  /** Condition keys from types/combat-conditions.ts */
  conditions: string[]
}
