import { REP_COLORS, standingOf, type RepStanding, type RepSubjectType, type RepTier, type RepTrack } from '~~/types/reputation'

export interface RepRowData extends RepStanding {
  id: number
  name: string
  type: RepSubjectType
  image: string | null
  dead: boolean
  /** Not enough to change the word yet, but which way it's going (name = with one champion, null = the party) */
  lean: { up: boolean, name: string | null } | null
  /** The party's bar and each champion's, strongest first */
  tracks: RepTrack[]
}

/** Everyone with an opinion of the party, one entry each, however many bars they have */
export function useRepBoard() {
  const rep = useReputationStore()
  const story = useStoryBoardStore()
  const tone = useThemeTone()

  const colorOf = (tier: RepTier) => {
    const c = REP_COLORS[tier.color]
    return c ? tone(c) : 'rgba(var(--v-theme-on-surface), 0.45)'
  }
  function rowOf(e: { id: number, name: string }, type: RepSubjectType, playerId = 0): RepRowData {
    const all = rep.tracks.filter(t => t.subject_id === e.id)
    const moved = all.filter(t => t.kind === 'rep' && t.points && (!playerId || t.player_id === playerId))
    const most = moved.find(t => !t.player_id) ?? moved.sort((a, b) => Math.abs(b.points) - Math.abs(a.points))[0]
    const known = story.entityById(e.id)
    return {
      ...standingOf(all, type, playerId),
      id: e.id,
      name: e.name,
      type,
      image: known?.image_url ?? null,
      dead: type === 'NPC' && known?.status === 'dead',
      lean: most ? { up: most.points > 0, name: most.player_name } : null,
      tracks: [...all].sort((a, b) => (a.player_id ? 1 : 0) - (b.player_id ? 1 : 0) || Math.abs(b.points) - Math.abs(a.points)),
    }
  }
  /** Factions, top places and people the party met, plus anything tracked. For one champion: only who has an opinion of them. */
  function rows(type: RepSubjectType, playerId = 0): RepRowData[] {
    const tracked = new Set(rep.tracks.filter(t => t.subject_type === type && (!playerId || t.player_id === playerId)).map(t => t.subject_id))
    const all = type === 'Location' ? story.locations : story.entities.filter(e => e.type === type)
    const listed = (e: { id: number, parent_id?: number | null }) => tracked.has(e.id) || (!playerId && (type === 'Faction' || (type === 'Location' ? !e.parent_id : rep.isMet(e.id))))
    return all.filter(listed).map(e => rowOf(e, type, playerId))
      .sort((a, b) => Math.abs(b.points) - Math.abs(a.points) || Number(!!b.lean) - Number(!!a.lean) || a.name.localeCompare(b.name))
  }
  return { rows, rowOf, colorOf }
}
