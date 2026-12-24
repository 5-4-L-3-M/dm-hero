/** Repeats something while the page is open and the window is visible; the next round waits for the last one */
export function useWhileSeen(run: () => Promise<unknown>, pause: number) {
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  async function round() {
    if (!document.hidden) await run().catch(() => {})
    if (!stopped) timer = setTimeout(round, pause)
  }
  onMounted(round)
  onBeforeUnmount(() => {
    stopped = true
    clearTimeout(timer)
  })
}
