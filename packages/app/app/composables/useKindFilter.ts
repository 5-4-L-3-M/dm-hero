export interface KindOption { key: string, label: string, icon: string, color: string, n: number }

/** The kinds a list actually holds, biggest first, and the list cut down to the picked one */
export function useKindFilter<T>(list: () => T[], kindsOf: (entry: T) => string[], look: (key: string) => { label: string, icon: string, color: string }, max = 10) {
  const picked = ref<string | null>(null)
  const options = computed<KindOption[]>(() => {
    const n = new Map<string, number>()
    for (const e of list()) for (const k of new Set(kindsOf(e))) n.set(k, (n.get(k) ?? 0) + 1)
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max).map(([key, count]) => ({ key, n: count, ...look(key) }))
  })
  // The last one of a kind went away (archived, moved, searched past): show everything again
  watch(options, (o) => {
    if (picked.value && !o.some(x => x.key === picked.value)) picked.value = null
  })
  const shown = computed(() => (picked.value ? list().filter(e => kindsOf(e).includes(picked.value!)) : list()))
  return { picked, options, shown }
}
