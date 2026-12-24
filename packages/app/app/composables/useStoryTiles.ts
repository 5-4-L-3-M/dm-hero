import { cleanFocus, stageOf, storyPictures, storylineColor, type LinkedEntity, type StoryCluster, type StoryStage } from '~~/types/story'

export interface StoryTileData {
  stage: StoryStage
  /** The picture on it: picked by hand, or the best fit nobody else shows */
  image: string | null
  focus: string
  /** Pictures of who and what is in it, best first */
  options: LinkedEntity[]
  people: LinkedEntity[]
  color: string
  /** Scenes not played or cut yet */
  open: number
  tonight: boolean
}

/** What every story looks like on the board. Used by the wall, the opened story and the picture picker. */
export function useStoryTiles() {
  const store = useStoryBoardStore()

  const tiles = computed(() => {
    const out = new Map<number, StoryTileData>()
    const taken = new Set<string>()
    // By id, so dragging a story around never changes anyone's picture
    for (const c of [...store.clusters].sort((a, b) => a.id - b.id)) {
      const beats = store.beatsOf(c.id)
      const line = store.storylines.find(l => l.id === c.storyline_id)
      const options = storyPictures(c, beats, store.entities, line?.name)
      const image = c.image_url ?? (options.find(e => !taken.has(e.image_url!)) ?? options[0])?.image_url ?? null
      if (image) taken.add(image)
      out.set(c.id, {
        stage: stageOf(c, beats),
        image,
        focus: (cleanFocus(c.image_focus) ?? '50 22').split(' ').map(n => `${n}%`).join(' '),
        options,
        people: options.filter(e => e.type === 'NPC' || e.type === 'Player'),
        color: line ? storylineColor(line) : 'primary',
        open: beats.filter(b => b.status === 'idea' || b.status === 'ready').length,
        tonight: beats.some(b => b.tray_order !== null),
      })
    }
    return out
  })

  const tileOf = (c: Pick<StoryCluster, 'id'>) => tiles.value.get(c.id)
  return { tiles, tileOf }
}

/** What is being dragged on the board right now: a story, or a loose scene */
export const useStoryDrag = () => useState<{ kind: 'story' | 'scene', id: number } | null>('storyDrag', () => null)
