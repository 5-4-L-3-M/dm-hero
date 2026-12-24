import { firstName } from '~~/types/names'

/** What each champion has coming up, and when they last had a scene */
export function useSpotlight() {
  const story = useStoryBoardStore()
  const store = useTonightStore()
  const { champions, championsOf } = useChampions()
  const { t } = useI18n()
  return computed(() => champions.value.map((c) => {
    const all = story.tray.filter(b => !b.skipped && championsOf(b).some(x => x.id === c.id))
    const scenes = all.filter(b => b.status !== 'idea')
    const ideas = all.filter(b => b.status === 'idea')
    const plan = [scenes.length && t('tonight.champions.scenes', { n: scenes.length }, scenes.length), ideas.length && t('tonight.champions.ideas', { n: ideas.length }, ideas.length)].filter(Boolean).join(', ')
    const last = store.lastScene[c.id]
    return { ...c, first: firstName(c.name), scenes, ideas, nothing: !all.length, plan: plan || t('tonight.champions.nothing'), last: last ? t('tonight.champions.last', { n: last }) : t('tonight.champions.never'), lastShort: last ? t('tonight.champions.lastShort', { n: last }) : t('tonight.champions.neverShort') }
  }))
}
