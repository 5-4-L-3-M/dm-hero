<template>
  <FactionAgendaList v-if="card.full" :campaign-id="campaignId" hide-title />
  <div v-else class="d-flex flex-column h-100">
    <FitList v-if="active.length" v-slot="{ item: a }" :items="active" :row="42" :key-of="a => a.id">
      <ClockDial :size="a.clock_size" :filled="a.clock_filled" :color="a.clock_filled >= a.clock_size ? 'error' : 'warning'" :diameter="34" @update:filled="setFilled(a, $event)" />
      <button type="button" class="bare clock-row" @click="card.showAll()">
        <span class="clock-row__goal">{{ a.goal }}</span>
        <span class="clock-row__who">{{ a.faction_name }}</span>
      </button>
    </FitList>
    <div v-else-if="loaded" class="text-body-medium text-medium-emphasis">{{ $t('story.agenda.empty') }}</div>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'
import ClockDial from '~/components/story/ClockDial.vue'
import FactionAgendaList from '~/components/story/FactionAgendaList.vue'
import type { FactionAgenda } from '~~/types/story'

/** Faction plans ticking in the background: the dial, the plan, whose it is. */
const props = defineProps<{ campaignId: number }>()
const card = useBoardCard()
const agendas = ref<FactionAgenda[]>([])
const loaded = ref(false)
const active = computed(() => agendas.value.filter(a => a.status === 'active'))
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
