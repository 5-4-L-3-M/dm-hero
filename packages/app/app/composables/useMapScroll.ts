/**
 * Whether scrolling over a map zooms it. Off until the DM unlocks it, and
 * remembered per spot (Maps page, dashboard) on this computer.
 */
export function useMapScroll(spot: string) {
  const key = `dmhero.mapScroll.${spot}`
  const zooms = useState<boolean>(`map-scroll-${spot}`, () => false)
  onMounted(() => {
    try {
      zooms.value = localStorage.getItem(key) === '1'
    }
    catch {
      // storage blocked: it stays locked
    }
  })
  function toggle() {
    zooms.value = !zooms.value
    try {
      localStorage.setItem(key, zooms.value ? '1' : '0')
    }
    catch {
      // storage blocked: works for this visit
    }
  }
  return { zooms: readonly(zooms), toggle }
}
