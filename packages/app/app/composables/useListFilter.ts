import { closeLocationIds } from '~~/types/story'
import type { EntityLinks } from '~~/types/entity-peek'
import { ENTITY_COLORS } from '~/utils/entityColors'

export interface FilterOption { key: string, label: string, icon: string, color: string, n: number, image?: string | null }
export type FilterSection = 'status' | 'kinds' | 'players' | 'places' | 'factions'
export interface FilterEntry { id: number, name: string, folder_id?: number | null }

export const NO_STATUS = '-'

interface Setup<T extends FilterEntry> {
  /** What the page shows without a filter */
  list: () => T[]
  /** Everything, entries in folders too: a filter looks through all of it */
  all: () => T[]
  kindsOf: (entry: T) => string[]
  kindLook: (key: string) => { label: string, icon: string, color: string }
  statusOf?: (entry: T) => string
  statusLook?: (key: string) => { label: string, icon: string, color: string }
}

/**
 * One filter for a list: status, kind, champion, place, faction, and "near
 * the party". Two choices in one section mean either; sections add up.
 */
export function useListFilter<T extends FilterEntry>(setup: Setup<T>) {
  const campaign = useCampaignStore()
  const story = useStoryBoardStore()
  const party = usePartyStore()
  const links = ref<Record<number, EntityLinks>>({})
  const picked = reactive<Record<FilterSection, string[]>>({ status: [], kinds: [], players: [], places: [], factions: [] })
  const near = ref(false)

  const { version } = useLiveRefresh()
  watch([() => campaign.activeCampaignIdNumber, version], async ([id]) => {
    if (import.meta.server || !id) return
    story.load(id)
    links.value = await $fetch<Record<number, EntityLinks>>('/api/links' as string, { query: { campaignId: id } }).catch(() => links.value)
  }, { immediate: true })

  const active = computed(() => near.value || Object.values(picked).some(p => p.length))
  const linkIds = (e: T, section: 'players' | 'places' | 'factions') => links.value[e.id]?.[section] ?? []
  /** A place and everything inside it: "Low town" finds the baker on its market */
  function inside(ids: number[]): Set<number> {
    const set = new Set(ids)
    for (let before = -1; before !== set.size;) {
      before = set.size
      for (const l of story.locations) if (l.parent_id && set.has(l.parent_id)) set.add(l.id)
    }
    return set
  }
  const partyPlace = computed(() => party.now?.place ?? null)
  const close = computed(() => closeLocationIds(partyPlace.value?.id ?? null, story.locations))
  const wantedPlaces = computed(() => inside(picked.places.map(Number)))

  const passes = (e: T, skip?: FilterSection) => {
    const any = (section: FilterSection, has: (key: string) => boolean) => skip === section || !picked[section].length || picked[section].some(has)
    return (!near.value || linkIds(e, 'places').some(id => close.value.has(id)))
      && any('status', k => (setup.statusOf?.(e) || NO_STATUS) === k)
      && any('kinds', k => setup.kindsOf(e).includes(k))
      && any('players', k => linkIds(e, 'players').includes(Number(k)))
      && any('factions', k => linkIds(e, 'factions').includes(Number(k)))
      && (skip === 'places' || !picked.places.length || linkIds(e, 'places').some(id => wantedPlaces.value.has(id)))
  }
  const shown = computed(() => (active.value ? setup.all().filter(e => passes(e)) : setup.list()))

  /** What there is to pick, biggest first; the numbers follow the other sections */
  function count(section: FilterSection, keysOf: (e: T) => string[], look: (key: string) => Omit<FilterOption, 'key' | 'n'> | null): FilterOption[] {
    const n = new Map<string, number>(picked[section].map(k => [k, 0]))
    for (const e of setup.all()) if (passes(e, section)) for (const k of new Set(keysOf(e))) n.set(k, (n.get(k) ?? 0) + 1)
    return [...n].flatMap(([key, n]) => {
      const l = look(key)
      return l ? [{ key, n, ...l }] : []
    }).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
  }
  const named = (icon: string, color: string) => (key: string) => {
    const e = story.entityById(Number(key))
    return e ? { label: e.name, icon, color } : null
  }
  const sections = computed<{ key: FilterSection, options: FilterOption[] }[]>(() => [
    { key: 'status' as const, options: setup.statusLook ? count('status', e => [setup.statusOf!(e) || NO_STATUS], setup.statusLook) : [] },
    { key: 'kinds' as const, options: count('kinds', setup.kindsOf, setup.kindLook) },
    { key: 'players' as const, options: count('players', e => linkIds(e, 'players').map(String), (key) => {
      const p = story.players.find(p => p.id === Number(key))
      return p ? { label: p.name.split(' ')[0]!, icon: 'mdi-account-star', color: ENTITY_COLORS.player, image: p.image_url } : null
    }) },
    { key: 'factions' as const, options: count('factions', e => linkIds(e, 'factions').map(String), named('mdi-shield', ENTITY_COLORS.faction)) },
    { key: 'places' as const, options: count('places', e => linkIds(e, 'places').map(String), named('mdi-map-marker', ENTITY_COLORS.location)) },
  ].filter(s => s.options.length))

  /** Every status and kind there is, whatever the list shows now: what the symbols mean */
  const legend = computed(() => {
    const all = (keysOf: (e: T) => string[], look: Setup<T>['kindLook']) => [...new Set(setup.all().flatMap(keysOf))].map(key => ({ key, ...look(key) })).sort((a, b) => a.label.localeCompare(b.label))
    return [
      { key: 'status' as const, items: setup.statusLook ? all(e => [setup.statusOf!(e) || NO_STATUS], setup.statusLook) : [] },
      { key: 'kinds' as const, items: all(setup.kindsOf, setup.kindLook) },
    ].filter(g => g.items.length)
  })

  /** The choices in words, for the button */
  const chosen = computed(() => sections.value.flatMap(s => s.options.filter(o => picked[s.key].includes(o.key))))
  function toggle(section: FilterSection, key: string) {
    const list = picked[section]
    picked[section] = list.includes(key) ? list.filter(k => k !== key) : [...list, key]
  }
  const toggleNear = () => {
    near.value = !near.value
  }
  function clear() {
    near.value = false
    for (const key of Object.keys(picked) as FilterSection[]) picked[key] = []
  }
  return { near, partyPlace, picked, active, shown, sections, legend, chosen, toggle, toggleNear, clear }
}
export type ListFilter = Pick<ReturnType<typeof useListFilter>, 'near' | 'partyPlace' | 'picked' | 'active' | 'sections' | 'legend' | 'chosen' | 'toggle' | 'toggleNear' | 'clear'> & { shown: Ref<unknown[]> }
