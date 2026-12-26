import { TAB_COLORS } from '~~/types/dashboard'
import { colorCss, storylineColor, type StoryBeat } from '~~/types/story'

/** The run sheet's quests and their colors: a quest has its story's color; a second quest of the same story gets one of its own */
export function useQuestColors() {
  const plan = useSessionPlan()
  const story = useStoryBoardStore()
  const tone = useThemeTone()
  const groupOf = (b: StoryBeat) => plan.groups.value.find(g => g.beats.some(x => x.id === b.id))
  const colors = computed(() => {
    const out = new Map<string, string>()
    const spare = TAB_COLORS.map(c => tone(c))
    for (const g of plan.groups.value) {
      const line = story.storylines.find(l => l.id === g.cluster?.storyline_id)
      const own = line ? colorCss(storylineColor(line)) : null
      const used = new Set(out.values())
      out.set(g.key, !g.cluster ? 'color-mix(in srgb, rgb(var(--v-theme-on-surface)) 60%, rgb(var(--v-theme-surface)))' : own && !used.has(own) ? own : spare.find(c => !used.has(c)) ?? spare[0]!)
    }
    return out
  })
  const colorOf = (key?: string) => colors.value.get(key ?? '') ?? tone(TAB_COLORS[0])
  return { groupOf, colorOf }
}
