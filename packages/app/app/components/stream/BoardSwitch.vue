<template>
  <!-- What lies in the map's place: the map, or one of the player boards -->
  <div class="switch">
    <button v-for="x in choices" :key="x.key" type="button" class="bare choice" :class="{ 'choice--on': x.on }" :aria-pressed="x.on" @click="run(store.show(x.live))"><v-icon size="18">{{ x.icon }}</v-icon>{{ x.name }}</button>
    <v-btn icon="mdi-pencil" size="x-small" variant="text" to="/player-board" :aria-label="$t('nav.playerBoard')" :title="$t('nav.playerBoard')" />
  </div>
</template>

<script setup lang="ts">
import type { LiveBoard } from '~~/types/player-board'

const store = usePlayerBoardStore()
const world = useWorldStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const load = () => Promise.all([store.load(campaign.activeCampaignIdNumber, true), world.load(campaign.activeCampaignIdNumber)])
onMounted(load)
watch(() => campaign.activeCampaignIdNumber, load)

const choices = computed(() => [
  { key: 'map', name: t('playerBoard.map'), icon: 'mdi-map', live: null as LiveBoard | null, on: store.loaded && !store.live },
  ...[...store.boards.map(b => ({ kind: 'board' as const, b, icon: 'mdi-pin' })), ...world.boards.filter(b => b.for_players).map(b => ({ kind: 'quest' as const, b, icon: b.icon }))]
    .map(({ kind, b, icon }) => ({ key: `${kind}-${b.id}`, name: b.name, icon, live: { kind, board_id: b.id } as LiveBoard, on: store.isLive(kind, b.id) })),
])
async function run(action: Promise<unknown>) {
  try {
    await action
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
    await load()
  }
}
</script>

<style scoped>
.switch {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.choice {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 7px 12px;
  font-size: 14px;
  font-weight: 600;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border-radius: 10px;
}
.choice:hover {
  background: rgba(var(--v-theme-primary), 0.16);
}
.choice--on,
.choice--on:hover {
  color: #fff;
  background: #c0392f;
}
</style>
