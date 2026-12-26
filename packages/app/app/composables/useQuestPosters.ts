import { storylineColor, type LinkedEntity, type Quest } from '~~/types/story'

export interface QuestPoster { image: string | null, focus?: string, /** Its storyline's color */ color: string | null, line: string | null, givers: LinkedEntity[] }

/** What a quest looks like pinned up: its own picture, its story's, the place, or who asked for it */
export function useQuestPosters() {
  const store = useStoryBoardStore()
  const { tileOf } = useStoryTiles()
  const pictureAt = (id: number | null) => {
    // A room without a picture shows the house it's in
    const seen = new Set<number>()
    for (let at = id; at && !seen.has(at); at = store.locations.find(l => l.id === at)?.parent_id ?? null) {
      seen.add(at)
      const image = store.entityById(at)?.image_url
      if (image) return image
    }
    return null
  }
  return (q: Quest): QuestPoster => {
    const line = store.storylines.find(l => l.id === q.storyline_id)
    const story = store.clusters.find(c => c.quest_id === q.id)
    const chosen = story?.image_url ? tileOf(story) : undefined
    const givers = q.givers.map(g => ({ ...g, image_url: store.entityById(g.id)?.image_url }))
    const own = store.entityById(q.id)?.image_url ?? null
    return {
      image: own ?? chosen?.image ?? pictureAt(q.location_id) ?? (story && tileOf(story)?.image) ?? givers.find(g => g.image_url)?.image_url ?? null,
      focus: own ? undefined : chosen?.focus,
      line: line?.name ?? null,
      color: line ? storylineColor(line) : null,
      givers,
    }
  }
}
