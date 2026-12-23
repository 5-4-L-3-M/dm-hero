const KEY = 'dmhero.openSections'
const open = reactive(new Set<string>())
let read = false

/** Which folded headings are open ("Personality", "What they know"…), the same on every entry */
export function useOpenSections() {
  onMounted(() => {
    if (read) return
    read = true
    try {
      for (const h of JSON.parse(localStorage.getItem(KEY) || '[]') as string[]) open.add(h)
    }
    catch {
      // storage blocked: everything starts folded
    }
  })
  const key = (heading: string) => heading.toLowerCase().replace(/\s*\(.*$/, '').trim()
  function toggle(heading: string) {
    const k = key(heading)
    if (!open.delete(k)) open.add(k)
    try {
      localStorage.setItem(KEY, JSON.stringify([...open]))
    }
    catch {
      // storage blocked: works for this visit
    }
  }
  return { isOpen: (heading: string) => open.has(key(heading)), toggle }
}
