<template>
  <button type="button" class="bare run-move" :aria-label="$t('dashboardBoards.cards.nextSession.moveTo')" @click.stop>
    <v-icon size="19">mdi-swap-vertical</v-icon>
    <v-menu v-model="open" activator="parent" location="bottom end">
      <v-list density="compact" :aria-label="$t('dashboardBoards.cards.nextSession.moveTo')">
        <v-list-item v-for="g in RUN_GROUPS" :key="g" :title="$t(`dashboardBoards.cards.nextSession.groups.${g}`)" :active="runGroupOf(beat) === g" @click="moveTo(beat, g)">
          <template #prepend><v-icon :style="{ color: colorOf(g) }">{{ RUN_GROUP_LOOK[g].icon }}</v-icon></template>
        </v-list-item>
      </v-list>
    </v-menu>
    <v-tooltip activator="parent" location="top" :disabled="open">{{ $t('dashboardBoards.cards.nextSession.moveTo') }}</v-tooltip>
  </button>
</template>

<script setup lang="ts">
import { RUN_GROUP_LOOK } from '~/utils/runGroups'
import { RUN_GROUPS, type StoryBeat } from '~~/types/story'

/** Move a scene to another part of the run sheet. */
defineProps<{ beat: StoryBeat }>()
const { colorOf, moveTo, runGroupOf } = useRunGroups()
const open = ref(false)
</script>

<style scoped>
.run-move {
  display: grid;
  place-items: center;
  width: 32px;
  height: 36px;
  border-radius: 8px;
}
.run-move:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
</style>
