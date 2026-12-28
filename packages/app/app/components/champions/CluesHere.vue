<template>
  <!-- Champions' clues tied to this place, person or scene, still to be found -->
  <div v-if="here.length" class="here">
    <button v-for="c in here" :key="`${c.goal.id}-${c.way.id}`" type="button" class="bare one" :style="{ '--k': tone(WAY_LOOKS[c.way.kind].color) }" @click.stop="world.clue = { goal: c.goal.id, way: c.way.id }">
      <v-icon size="19">{{ WAY_LOOKS[c.way.kind].icon }}</v-icon>
      <span>{{ c.way.text }}<small>{{ $t('champions.clueOf', { name: c.name }) }}</small></span>
      <v-icon size="17" class="ml-auto">{{ WAY_STATE_ICONS[c.way.state] }}</v-icon>
    </button>
  </div>
</template>

<script setup lang="ts">
import { WAY_LOOKS, WAY_STATE_ICONS } from '~~/types/champions'

const props = defineProps<{ entityId?: number | null, beatId?: number | null }>()
const world = useWorldStore()
const campaign = useCampaignStore()
const tone = useThemeTone()
const { champions } = useChampions()
onMounted(() => world.load(campaign.activeCampaignIdNumber))
const here = computed(() => world.goals.filter(g => !g.done).flatMap(goal => goal.ways
  .filter(w => (w.state === 'open' || w.state === 'hinted') && (
    (!!props.beatId && !!w.beats?.includes(props.beatId))
    || (!!props.entityId && (w.place_id === props.entityId || w.entity_id === props.entityId || !!w.links?.includes(props.entityId)))))
  .map(way => ({ goal, way, name: champions.value.find(c => c.id === goal.player_id)?.first ?? '' }))))
</script>

<style scoped>
.here {
  display: grid;
  gap: 6px;
  margin: 10px 0;
}
.one {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.3;
  text-align: left;
  cursor: pointer;
  background: color-mix(in srgb, var(--k) 13%, transparent);
  border-radius: 11px;
}
.one:hover {
  background: color-mix(in srgb, var(--k) 25%, transparent);
}
.one > .v-icon:first-child {
  color: var(--k);
}
.one small {
  display: block;
  font-size: 12.5px;
  font-weight: 400;
  opacity: 0.75;
}
</style>
