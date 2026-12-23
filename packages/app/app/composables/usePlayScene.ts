import type { StoryBeat } from '~~/types/story'

/** Mark a scene played (logged to the newest session) or take it off the list, with one step back. */
export function usePlayScene() {
  const story = useStoryBoardStore()
  const last = ref<{ id: number, title: string, status: StoryBeat['status'], played_session_id: number | null, tray: number[] } | null>(null)
  const undoOpen = ref(false)

  async function newestSession(): Promise<number | null> {
    const list = await $fetch<Array<{ id: number, session_number: number | null }>>('/api/sessions', { query: { campaignId: story.campaignId } }).catch(() => [])
    return [...list].sort((a, b) => (b.session_number ?? 0) - (a.session_number ?? 0) || b.id - a.id)[0]?.id ?? null
  }
  function remember(b: StoryBeat) {
    last.value = { id: b.id, title: b.title, status: b.status, played_session_id: b.played_session_id, tray: story.tray.map(x => x.id) }
  }
  async function played(b: StoryBeat) {
    remember(b)
    const session = await newestSession()
    await story.updateBeat(b.id, session ? { played_session_id: session } : { status: 'played', in_tray: false })
    undoOpen.value = true
  }
  async function takeOff(b: StoryBeat) {
    remember(b)
    await story.updateBeat(b.id, { in_tray: false })
    undoOpen.value = true
  }
  async function undo() {
    const l = last.value
    undoOpen.value = false
    if (!l) return
    last.value = null
    await story.updateBeat(l.id, { status: l.status, played_session_id: l.played_session_id, in_tray: true })
    await story.saveOrder({ tray: l.tray })
  }
  return { played, takeOff, undo, last, undoOpen }
}
