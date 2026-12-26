<template>
  <button type="button" class="bare run-more" :aria-label="$t('story.run.more')" @click.stop>
    <v-icon size="20">mdi-dots-vertical</v-icon>
    <v-menu v-model="open" activator="parent" location="bottom end">
      <v-list density="compact" :aria-label="$t('story.run.more')">
        <v-list-subheader>{{ $t('dashboardBoards.cards.nextSession.moveTo') }}</v-list-subheader>
        <v-list-item v-for="g in RUN_GROUPS" :key="g" :title="$t(`dashboardBoards.cards.nextSession.groups.${g}`)" :active="runGroupOf(beat) === g" @click="moveTo(beat, g)">
          <template #prepend><v-icon :style="{ color: colorOf(g) }">{{ RUN_GROUP_LOOK[g].icon }}</v-icon></template>
        </v-list-item>
        <v-divider class="my-1" />
        <v-list-item :title="$t('story.run.moveUp')" prepend-icon="mdi-arrow-up" :disabled="first" @click="$emit('move', -1)" />
        <v-list-item :title="$t('story.run.moveDown')" prepend-icon="mdi-arrow-down" :disabled="last" @click="$emit('move', 1)" />
        <v-divider class="my-1" />
        <v-list-item :title="$t('story.clocks.addForBeat')" prepend-icon="mdi-timer-plus-outline" @click="$emit('timer')" />
        <v-list-item v-if="reputation" :title="$t('reputation.short')" prepend-icon="mdi-scale-balance" @click="$emit('reputation')" />
        <v-list-item :title="$t('story.run.skip')" prepend-icon="mdi-calendar-remove" @click="$emit('off')" />
      </v-list>
    </v-menu>
    <v-tooltip activator="parent" location="top" :disabled="open">{{ $t('story.run.more') }}</v-tooltip>
  </button>
</template>

<script setup lang="ts">
import { RUN_GROUP_LOOK } from '~/utils/runGroups'
import { RUN_GROUPS, type StoryBeat } from '~~/types/story'

/** Everything else a scene on the run sheet page can do, out of the way until it's needed. */
defineProps<{ beat: StoryBeat, first?: boolean, last?: boolean, /** Someone in it whose opinion can change */ reputation?: boolean }>()
defineEmits<{ move: [dir: -1 | 1], timer: [], reputation: [], off: [] }>()
const { colorOf, moveTo, runGroupOf } = useRunGroups()
const open = ref(false)
</script>

<style scoped>
.run-more {
  display: grid;
  place-items: center;
  width: 32px;
  height: 36px;
  border-radius: 8px;
}
.run-more:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
</style>
