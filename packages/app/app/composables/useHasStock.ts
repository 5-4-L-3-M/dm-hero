/** A place that sells something gets its Shop tab, whatever kind of place it is */
export function useHasStock(locationId: () => number | null | undefined) {
  const hasStock = ref(false)
  watch(locationId, async (id) => {
    hasStock.value = false
    if (!id) return
    const items = await $fetch<unknown[]>(`/api/locations/${id}/shop`).catch(() => [])
    if (locationId() === id) hasStock.value = items.length > 0
  }, { immediate: true })
  return hasStock
}
