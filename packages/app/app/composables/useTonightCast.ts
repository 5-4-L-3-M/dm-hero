/** The people and places in tonight's scenes (skipped ones left out) */
export function useTonightCast() {
  const story = useStoryBoardStore()
  const scenes = computed(() => story.tray.filter(b => !b.skipped))
  const collect = (type: string) => {
    const seen = new Map<number, { id: number, name: string, image: string | null }>()
    const add = (id: number, name: string) => seen.set(id, { id, name, image: story.entities.find(e => e.id === id)?.image_url ?? null })
    for (const b of scenes.value) {
      if (type === 'Location' && b.location_id && b.location_name) add(b.location_id, b.location_name)
      for (const e of b.entities) if (e.type === type) add(e.id, e.name)
    }
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name))
  }
  return { scenes, people: computed(() => collect('NPC')), places: computed(() => collect('Location')) }
}
