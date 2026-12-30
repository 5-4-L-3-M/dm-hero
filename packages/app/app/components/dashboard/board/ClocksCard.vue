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

/** Everything that's ticking: timers on their own, a story's clock, and what the factions are up to. */
const props = defineProps<{ campaignId: number }>()
const card = useBoardCard()
const { timers, stories, factions, loaded } = useTicking(() => props.campaignId, () => !card.full)
const all = computed(() => [...timers.value, ...stories.value, ...factions.value])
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
