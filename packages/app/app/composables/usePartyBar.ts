const KEY = 'dmhero.partyBar'

/** Whether the party bar is showing; remembered on this computer */
export function usePartyBar() {
  const shown = useState<boolean>('party-bar', () => true)
  onMounted(() => {
    try {
      shown.value = localStorage.getItem(KEY) !== '0'
    }
    catch {
      // storage blocked: it's just shown
    }
  })
  function toggle() {
    shown.value = !shown.value
    try {
      localStorage.setItem(KEY, shown.value ? '1' : '0')
    }
    catch {
      // storage blocked: works for this visit
    }
  }
  return { shown: readonly(shown), toggle }
}
