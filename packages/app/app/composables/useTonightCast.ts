import { sessionPeople, setSessionPerson } from '~/utils/sessionCast'

/** The people and places of the coming session: from its scenes, with who the DM added or took off */
export function useTonightCast() {
  const story = useStoryBoardStore()
  const scenes = computed(() => story.tray.filter(b => !b.skipped))
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
  const people = computed(() => {
    const linked = new Map(story.tray.flatMap(b => b.entities).map(e => [e.id, e.name]))
    return sessionPeople(story.tray, story.settings.cast).flatMap((id) => {
      const e = story.entityById(id)
      const name = e?.name ?? linked.get(id)
      return name ? [{ id, name, image: e?.image_url ?? null }] : []
    }).sort(byName)
  })
  const places = computed(() => {
    const seen = new Map<number, { id: number, name: string, image: string | null }>()
    const add = (id: number, name: string) => seen.set(id, { id, name, image: story.entityById(id)?.image_url ?? null })
    for (const b of scenes.value) {
      if (b.location_id && b.location_name) add(b.location_id, b.location_name)
      for (const e of b.entities) if (e.type === 'Location') add(e.id, e.name)
    }
    return [...seen.values()].sort(byName)
  })
  const setPerson = (id: number, on: boolean) => story.saveSettings({ cast: setSessionPerson(story.settings.cast, story.tray, id, on) })
  return { scenes, people, places, setPerson }
}
