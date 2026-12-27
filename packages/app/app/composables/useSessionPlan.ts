import { runGroupOf } from '~/utils/runGroups'
import type { StoryBeat, StoryCluster } from '~~/types/story'

/** What the next session looks like, from the story board's tray. */
export function useSessionPlan() {
  const story = useStoryBoardStore()
  const tray = computed(() => story.tray)
  const clusterOf = (b: StoryBeat): StoryCluster | null => story.board?.clusters.find(c => c.id === b.cluster_id) ?? null

  /** Tray beats grouped by their quest / cluster, in tray order */
  const groups = computed(() => {
    const out: Array<{ key: string, cluster: StoryCluster | null, beats: StoryBeat[] }> = []
    for (const b of tray.value) {
      const c = clusterOf(b)
      const key = c ? `c${c.id}` : 'loose'
      let g = out.find(x => x.key === key)
      if (!g) out.push(g = { key, cluster: c, beats: [] })
      g.beats.push(b)
    }
    return out
  })

  /** The first scene that's still to come (skipped ones wait where they are; maybes and places have no turn) */
  const upNext = computed(() => tray.value.find(b => b.status !== 'played' && !b.skipped && runGroupOf(b) === 'main') ?? null)

  return { tray, upNext, groups }
}

export interface SessionRow {
  id: number
  session_number: number | null
  title: string
  date: string | null
  summary: string | null
}

/** Plain text from a session summary (markdown / html) */
export function summaryText(s: string | null | undefined): string {
  return (s ?? '').replace(/<[^>]+>/g, ' ').replace(/[#*_`>]+/g, '').replace(/[^\S\n]+\n/g, '\n').replace(/\n[\u2800\s]*\n/g, '\n\n').trim()
}
