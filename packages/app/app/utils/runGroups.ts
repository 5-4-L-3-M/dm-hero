import { samePlace, sceneTitle } from '~/utils/sceneHeadings'
import type { RunGroup, StoryBeat } from '~~/types/story'

export const RUN_GROUP_LOOK: Record<RunGroup, { icon: string, color: string }> = {
  main: { icon: 'mdi-movie-open', color: '#e0846a' },
  maybe: { icon: 'mdi-source-branch', color: '#edb565' },
  place: { icon: 'mdi-map-marker', color: '#6fbf9a' },
}

type Scene = Pick<StoryBeat, 'title' | 'location_name' | 'run_group' | 'run_if'>

/** "(if they go) The mill" → "If they go" */
function ifInTitle(title: string): string {
  return sceneTitle(title).note.split(' · ').find(n => /^(if|falls|wenn)\s/i.test(n)) ?? ''
}

/** What has to happen first: typed by hand, or what the title says in brackets */
export const runConditionOf = (b: Scene): string => b.run_if || ifInTitle(b.title)

/** "If they go" and "If found" are told apart at a glance */
export function conditionLook(text: string): { icon: string, color: string } {
  if (/\b(found|find|gefunden|finden)\b/i.test(text)) return { icon: 'mdi-magnify', color: '#6f9fe8' }
  if (/\b(go|goes|gehen|hingehen)\b/i.test(text)) return { icon: 'mdi-walk', color: '#edb565' }
  if (/\b(ask|asks|talk|talks|fragen|reden)\b/i.test(text)) return { icon: 'mdi-forum', color: '#53b98a' }
  return { icon: 'mdi-source-branch', color: '#edb565' }
}

/** Where a scene stands on the run sheet: chosen by hand, or read from its title. A scene named like its place is a place to wander into. */
export function runGroupOf(b: Scene): RunGroup {
  if (b.run_group) return b.run_group
  if (runConditionOf(b)) return 'maybe'
  return samePlace(b.location_name ?? '', sceneTitle(b.title).title) ? 'place' : 'main'
}

/** The whole list again after a scene was dropped between others; everything else keeps its order */
export function orderAfterDrop(all: number[], group: number[], moved: number): number[] {
  const rest = all.filter(id => id !== moved)
  const at = group.indexOf(moved)
  const next = group[at + 1]
  const before = group[at - 1]
  const to = next !== undefined ? rest.indexOf(next) : before !== undefined ? rest.indexOf(before) + 1 : rest.length
  return [...rest.slice(0, to), moved, ...rest.slice(to)]
}
