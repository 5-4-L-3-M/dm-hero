/** Someone at a champion's side: an NPC of the campaign, or just a picture (a summon, a pet) */
export interface Companion {
  id: number
  player_id: number
  /** Their page, if they have one; name and picture follow it until changed here */
  entity_id: number | null
  name: string
  image_url: string | null
  /** With the champion right now: shown on the party bar and on stream */
  out: boolean
}
