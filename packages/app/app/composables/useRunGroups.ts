import { runConditionOf, orderAfterDrop, runGroupOf, RUN_GROUP_LOOK } from '~/utils/runGroups'
import { RUN_GROUPS, type RunGroup, type StoryBeat } from '~~/types/story'

/** The run sheet in its three parts, and moving a scene from one to another. */
export function useRunGroups() {
  const story = useStoryBoardStore()
  const tone = useThemeTone()
  const parts = computed(() => {
    const left = story.tray.filter(b => b.status !== 'played')
    return Object.fromEntries(RUN_GROUPS.map(g => [g, left.filter(b => runGroupOf(b) === g)])) as Record<RunGroup, StoryBeat[]>
  })
  /** Only what happens is counted; the rest has no order to keep */
  const numbers = computed(() => new Map(parts.value.main.map((b, i) => [b.id, i + 1])))
  const colorOf = (g: RunGroup) => tone(RUN_GROUP_LOOK[g].color)

  async function moveTo(b: StoryBeat, group: RunGroup) {
    if (runGroupOf(b) === group) return
    const was = b.run_group
    b.run_group = group // shown right away
    await story.updateBeat(b.id, { run_group: group }).catch((e) => {
      b.run_group = was
      throw e
    })
  }
  /** Dropped in a part of the sheet, between two others */
  async function drop(group: RunGroup, beats: StoryBeat[], moved: StoryBeat) {
    const order = orderAfterDrop(story.tray.map(b => b.id), beats.map(b => b.id), moved.id)
    const other = runGroupOf(moved) !== group
    if (other) moved.run_group = group // both shown right away
    await story.saveOrder({ tray: order })
    if (other) await story.updateBeat(moved.id, { run_group: group })
  }
  return { parts, numbers, colorOf, moveTo, drop, runGroupOf, runConditionOf }
}
