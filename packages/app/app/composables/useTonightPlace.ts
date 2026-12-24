import { sharedPlace, tonightPlaces, type TonightBlock, type TonightPlace } from '~~/types/tonight'
import { BEAT_KIND_ICONS, type LinkedEntity } from '~~/types/story'

/** The places in one scene list, and the town they're all in */
export function useTonightPlaces(block: () => TonightBlock | undefined) {
  const story = useStoryBoardStore()
  const store = useTonightStore()
  const parents = computed(() => new Map(story.locations.map(l => [l.id, l.parent_id])))
  const parentOf = (id: number) => parents.value.get(id) ?? null
  const places = computed(() => {
    const b = block()
    return b ? tonightPlaces(store.scenesOf(b.id), { whereabouts: store.whereabouts, parentOf, here: b.config.here }) : []
  })
  /** Only when it says something: not for the whole world */
  const town = computed(() => {
    const ids = places.value.flatMap(p => p.placeId ?? [])
    const id = sharedPlace(ids, parentOf)
    return id && parentOf(id) ? story.locations.find(l => l.id === id)?.name ?? null : null
  })
  return { places, town }
}

/** How a place on the Tonight page looks: its name, picture and symbol */
export function useTonightPlace(place: () => TonightPlace) {
  const story = useStoryBoardStore()
  const store = useTonightStore()
  const { t } = useI18n()
  const { getLocationTypeIcon } = useEntityIcons()
  const nameOf = (id: number | null | undefined) => story.locations.find(l => l.id === id)?.name ?? ''
  const title = computed(() => {
    const p = place()
    if (!p.placeId) return p.scenes[0]?.title ?? ''
    const name = nameOf(p.placeId) || p.scenes.find(b => b.location_id === p.placeId)?.location_name || ''
    return p.around ? t('tonight.places.around', { place: name }) : name
  })
  const image = computed(() => {
    const p = place()
    const seen = new Set<number>()
    // A room without a picture shows the house it's in
    for (let at = p.placeId; at && !seen.has(at); at = story.locations.find(l => l.id === at)?.parent_id ?? null) {
      seen.add(at)
      const own = story.entityById(at)?.image_url
      if (own) return own
    }
    return p.scenes.flatMap(b => b.entities).map(e => story.entityById(e.id)).find(e => e?.image_url && e.type !== 'Player')?.image_url ?? null
  })
  const icon = computed(() => {
    const p = place()
    return p.placeId ? getLocationTypeIcon(story.entityById(p.placeId)?.kind) : BEAT_KIND_ICONS[p.scenes[0]?.kind ?? 'scene']
  })
  /** How someone who isn't there belongs to it */
  function whyOf(e: LinkedEntity) {
    const via = place().scenes.filter(b => b.entities.some(x => x.id === e.id)).map(b => b.title)
    const at = nameOf(store.whereabouts[e.id])
    return [via.length && t('tonight.places.via', { scenes: via.join(', ') }), at ? t('tonight.places.at', { place: at }) : t('tonight.places.unknown')].filter(Boolean).join(' · ')
  }
  return { title, image, icon, whyOf, nameOf }
}
