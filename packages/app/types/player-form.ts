/** Another shape a champion can take: a Wild Shape, a werewolf. Its stats are a creature's from the library. */
export interface PlayerForm {
  id: number
  player_id: number
  monster_id: number | null
  name: string
  image_url: string | null
  /** The form's own AC while it's on; null = theirs stays */
  ac: number | null
  /** true = a health bar of its own; false = the champion's own HP goes on counting */
  own_bar: boolean
  /** Max HP of that bar */
  hp_max: number | null
  /** The bar is empty: true = back in their own shape with the HP they had, false = really down */
  falls_back: boolean
  /** Temp HP they get when they turn */
  temp_hp: number
  on: boolean
  /** Their own HP, waiting while the form's bar counts */
  kept_hp: number | null
}
