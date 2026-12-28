export interface ListKind { key: string, label: string, icon: string, color: string }
export type ListView = 'grid' | 'list'
export type ListSort = 'az' | 'za' | 'new' | (string & {})

interface Setup<T> {
  /** Remembered under this name, one per list */
  key: string
  items: () => T[]
  name: (item: T) => string
  /** What the filter button offers; an item can be several kinds */
  kinds?: (item: T) => ListKind[]
  /** Newest first needs to know when it was made */
  made?: (item: T) => string | number | null | undefined
  /** More orders than A to Z, under their own names (listBar.sorts.*) */
  orders?: Record<string, (a: T, b: T) => number>
  /** Also searched, besides the name */
  words?: (item: T) => string
  /** The order it has before anyone picks one; without it, A to Z */
  own?: boolean
  /** Shorter than this: no bar at all */
  long?: number
}

/**
 * Any list that can grow: search, order, list or pictures, and one filter by
 * kind. Order and view are remembered per list; search and filter are not,
 * so nothing is ever missing the next time without a reason on screen.
 */
export function useGrowingList<T>(setup: Setup<T>) {
  const search = ref('')
  const picked = ref<string[]>([])
  const sort = ref<ListSort>(setup.own ? 'own' : 'az')
  const view = ref<ListView>('grid')

  const sorts = computed<ListSort[]>(() => [...(setup.own ? ['own'] : []), 'az', 'za', ...(setup.made ? ['new'] : []), ...Object.keys(setup.orders ?? {})])
  const STORE = `dmhero.list.${setup.key}`
  onMounted(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}') as { sort?: string, view?: string }
      if (saved.sort && sorts.value.includes(saved.sort)) sort.value = saved.sort
      if (saved.view === 'grid' || saved.view === 'list') view.value = saved.view
    }
    catch {
      // Nothing remembered: the list starts as it always does
    }
    watch([sort, view], () => {
      try {
        localStorage.setItem(STORE, JSON.stringify({ sort: sort.value, view: view.value }))
      }
      catch {
        // Storage blocked: it still works until the page is left
      }
    })
  })

  const kindsOf = (item: T) => setup.kinds?.(item) ?? []
  const options = computed(() => {
    const all = new Map<string, ListKind & { n: number }>()
    for (const item of setup.items()) for (const k of kindsOf(item)) all.set(k.key, { ...k, n: (all.get(k.key)?.n ?? 0) + 1 })
    return [...all.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
  })
  // A kind that is gone (the last one was deleted) can't keep the list empty
  const chosen = computed(() => options.value.filter(o => picked.value.includes(o.key)))
  const active = computed(() => !!search.value?.trim() || !!chosen.value.length)

  const shown = computed(() => {
    const q = (search.value ?? '').trim().toLowerCase()
    const keys = new Set(chosen.value.map(o => o.key))
    const list = setup.items().filter(item => (!q || `${setup.name(item)} ${setup.words?.(item) ?? ''}`.toLowerCase().includes(q))
      && (!keys.size || kindsOf(item).some(k => keys.has(k.key))))
    const az = (a: T, b: T) => setup.name(a).localeCompare(setup.name(b), undefined, { numeric: true })
    if (sort.value === 'own') return list
    if (sort.value === 'za') return list.sort((a, b) => az(b, a))
    if (sort.value === 'new') return list.sort((a, b) => String(setup.made!(b) ?? '').localeCompare(String(setup.made!(a) ?? ''), undefined, { numeric: true }) || az(a, b))
    const order = setup.orders?.[sort.value]
    return list.sort(order ? (a, b) => order(a, b) || az(a, b) : az)
  })
  const long = computed(() => setup.items().length >= (setup.long ?? 8))

  function toggle(key: string) {
    picked.value = picked.value.includes(key) ? picked.value.filter(k => k !== key) : [...picked.value, key]
  }
  function set(to: { search?: string, sort?: ListSort, view?: ListView }) {
    if (to.search !== undefined) search.value = to.search
    if (to.sort) sort.value = to.sort
    if (to.view) view.value = to.view
  }
  function clear() {
    search.value = ''
    picked.value = []
  }
  return reactive({ search, picked, sort, sorts, view, options, chosen, active, shown, long, toggle, set, clear })
}
export type GrowingList = Pick<ReturnType<typeof useGrowingList<unknown>>, 'search' | 'picked' | 'sort' | 'sorts' | 'view' | 'options' | 'chosen' | 'active' | 'long' | 'toggle' | 'set' | 'clear'> & { shown: unknown[] }
