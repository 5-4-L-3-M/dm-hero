import { colorCss, storylineColor, type StoryBeat } from '~~/types/story'

/** Each champion's colour, and which scenes are theirs (linked to them, or on their storyline) */
export function useChampions() {
  const story = useStoryBoardStore()
  const champions = computed(() => story.players.map((p, i) => {
    const line = story.storylines.find(l => l.player_id === p.id)
    return { ...p, first: p.name.split(' ')[0]!, color: colorCss(line ? storylineColor(line) : `story-${(i % 12) + 1}`) }
  }))
  function championsOf(b: StoryBeat) {
    const cluster = b.cluster_id ? story.clusters.find(c => c.id === b.cluster_id) : null
    const owner = cluster?.storyline_id ? story.storylines.find(l => l.id === cluster.storyline_id)?.player_id : null
    return champions.value.filter(c => c.id === owner || b.entities.some(e => e.type === 'Player' && e.id === c.id))
  }
  return { champions, championsOf }
}
