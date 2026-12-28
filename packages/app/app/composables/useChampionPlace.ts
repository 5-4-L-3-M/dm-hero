import { loudness, veilAt, type ChampionPath, type Way } from '~~/types/champions'

/** What the place the party is in means for champions: how thin the veil is, which ways in are here */
export function useChampionPlace() {
  const world = useWorldStore()
  const story = useStoryBoardStore()
  const at = computed(() => story.settings.party_location_id)
  const parents = computed(() => new Map(story.locations.map(l => [l.id, l.parent_id])))
  const veil = (placeId: number | null | undefined) => veilAt(placeId, world.veils, parents.value)
  const thin = computed(() => veil(at.value))
  const book = computed(() => world.books.find(b => at.value && b.location_ids.includes(at.value)) ?? null)
  /** Tied to nobody and nowhere, a way can turn up anywhere */
  const isHere = (w: Way) => {
    const bound = [w.place_id, w.entity_id].filter((id): id is number => !!id && isBound(id))
    return !book.value || !bound.length || bound.some(id => book.value!.location_ids.includes(id) || book.value!.npc_ids.includes(id))
  }
  const isBound = (id: number) => story.locations.some(l => l.id === id) || world.books.some(b => b.npc_ids.includes(id))
  const loudNow = (path: ChampionPath) => loudness(path, thin.value)
  return { thin, book, veil, isHere, loudNow }
}
