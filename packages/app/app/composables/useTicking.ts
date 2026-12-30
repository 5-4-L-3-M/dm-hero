import { sceneTitle } from '~/utils/sceneHeadings'
import { stageOf, type FactionAgenda } from '~~/types/story'

export interface Ticking {
  key: string
  name: string
  /** Its scene, story or faction */
  who: string | null
  size: number
  filled: number
  set: (filled: number) => unknown
}

/** Everything that's ticking, the same wherever it shows: timers on their own, a story's clock, and what the factions are up to */
export function useTicking(campaignId: () => number | null | undefined, wanted: () => boolean = () => true) {
  const story = useStoryBoardStore()
  const agendas = ref<FactionAgenda[]>([])
  const loaded = ref(false)

  const timers = computed<Ticking[]>(() => story.liveClocks.map((c) => {
    const scene = story.beats.find(b => b.id === c.beat_id)?.title ?? c.beat_title
    return { key: `t${c.id}`, name: c.label, who: scene ? sceneTitle(scene).title : null, size: c.clock_size, filled: c.clock_filled, set: n => story.updateClock(c.id, { clock_filled: n }) }
  }))
  const stories = computed<Ticking[]>(() => story.clusters.filter(c => c.clock_size && stageOf(c, story.beatsOf(c.id)) !== 'done').map(c => ({
    key: `s${c.id}`, name: c.clock_label || c.title, who: c.clock_label ? c.title : null, size: c.clock_size!, filled: c.clock_filled ?? 0, set: n => story.updateCluster(c.id, { clock_filled: n }),
  })))
  const factions = computed<Ticking[]>(() => agendas.value.filter(a => a.status === 'active').map(a => ({
    key: `f${a.id}`, name: a.goal, who: a.faction_name, size: a.clock_size, filled: a.clock_filled, set: n => setFilled(a, n),
  })))

  async function load() {
    const id = campaignId()
    if (!id || !wanted()) return
    agendas.value = await $fetch<FactionAgenda[]>('/api/story/agendas', { query: { campaignId: id } }).catch(() => [])
    loaded.value = true
  }
  const { version } = useLiveRefresh()
  watch([campaignId, version], load, { immediate: true })
  async function setFilled(a: FactionAgenda, filled: number) {
    a.clock_filled = filled
    Object.assign(a, await $fetch<FactionAgenda>(`/api/story/agendas/${a.id}` as string, { method: 'PATCH', body: { clock_filled: filled } }))
  }
  return { timers, stories, factions, loaded }
}
