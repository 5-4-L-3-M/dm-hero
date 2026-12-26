<template>
  <div v-if="card.full" class="all">
    <StoryClocks untitled />
    <template v-if="stories.length">
      <h4><v-icon size="18">mdi-script-text</v-icon>{{ $t('dashboardBoards.cards.clocks.stories') }}</h4>
      <div v-for="c in stories" :key="c.key" class="all__row">
        <ClockDial :size="c.size" :filled="c.filled" :color="c.filled >= c.size ? 'error' : 'warning'" :diameter="44" @update:filled="c.set" />
        <span class="clock-row"><span class="clock-row__goal">{{ c.name }}</span><span v-if="c.who" class="clock-row__who">{{ c.who }}</span></span>
      </div>
    </template>
    <h4><v-icon size="18">mdi-shield</v-icon>{{ $t('dashboardBoards.cards.clocks.factions') }}</h4>
    <FactionAgendaList :campaign-id="campaignId" hide-title />
  </div>
  <div v-else class="d-flex flex-column h-100">
    <FitList v-if="all.length" v-slot="{ item: c }" :items="all" :row="42" :key-of="c => c.key">
      <ClockDial :size="c.size" :filled="c.filled" :color="c.filled >= c.size ? 'error' : 'warning'" :diameter="34" @update:filled="c.set" />
      <button type="button" class="bare clock-row" @click="card.showAll()">
        <span class="clock-row__goal">{{ c.name }}</span>
        <span v-if="c.who" class="clock-row__who">{{ c.who }}</span>
      </button>
    </FitList>
    <div v-else-if="loaded" class="text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.clocks.empty') }}</div>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'
import ClockDial from '~/components/story/ClockDial.vue'
import FactionAgendaList from '~/components/story/FactionAgendaList.vue'
import StoryClocks from '~/components/story/StoryClocks.vue'
import { sceneTitle } from '~/utils/sceneHeadings'
import { stageOf, type FactionAgenda } from '~~/types/story'

/** Everything that's ticking: timers on their own, a story's clock, and what the factions are up to. */
const props = defineProps<{ campaignId: number }>()
interface Ticking {
  key: string
  name: string
  /** Its scene, story or faction */
  who: string | null
  size: number
  filled: number
  set: (filled: number) => unknown
}
const card = useBoardCard()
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
const all = computed(() => [...timers.value, ...stories.value, ...factions.value])

async function load() {
  if (card.full) return
  agendas.value = await $fetch<FactionAgenda[]>('/api/story/agendas', { query: { campaignId: props.campaignId } }).catch(() => [])
  loaded.value = true
}
const { version } = useLiveRefresh()
watch([() => props.campaignId, version], load, { immediate: true })
async function setFilled(a: FactionAgenda, filled: number) {
  a.clock_filled = filled
  Object.assign(a, await $fetch<FactionAgenda>(`/api/story/agendas/${a.id}` as string, { method: 'PATCH', body: { clock_filled: filled } }))
}
</script>

<style scoped>
.all h4 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 18px 0 8px;
  font-size: 0.9375rem;
}
.all__row {
  display: flex;
  align-items: center;
  padding: 5px 0;
}
.clock-row {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  margin-left: 10px;
  text-align: left;
}
.clock-row > span {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.clock-row__goal {
  font-size: 0.8125rem;
  font-weight: 600;
}
.clock-row__who {
  font-size: 0.75rem;
  opacity: 0.6;
}
</style>
