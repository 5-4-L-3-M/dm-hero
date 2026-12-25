import { samePlace, sceneTitle } from '~/utils/sceneHeadings'
import type { StoryBeat } from '~~/types/story'

/** What a scene looks like in a list: the picture of its place, and the faces in it */
export function useSceneLook() {
  const story = useStoryBoardStore()
  function lookOf(b: StoryBeat) {
    const places = [b.location_id, b.trigger_location_id, ...b.entities.filter(e => e.type === 'Location').map(e => e.id)]
    const title = sceneTitle(b.title)
    const place = b.location_name || b.trigger_location_name || ''
    return {
      image: places.map(id => story.entityById(id)?.image_url).find(Boolean) ?? null,
      title: title.title,
      note: title.note || (samePlace(place, title.title) ? '' : place),
      faces: b.entities.filter(e => e.type === 'NPC').flatMap((e) => {
        const image = story.entityById(e.id)?.image_url
        return image ? [{ id: e.id, name: e.name, image }] : []
      }),
    }
  }
  return { lookOf }
}
