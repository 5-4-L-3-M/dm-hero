<template>
  <span class="steps" role="img" :aria-label="stepsText(objectives)">
    <i v-for="(o, i) in objectives" :key="i" :class="{ on: o.done, missed: o.missed }" />
    <v-tooltip activator="parent" location="top">{{ stepsText(objectives) }}</v-tooltip>
  </span>
</template>

<script setup lang="ts">
import type { QuestObjective } from '~~/types/story'

/** One small pill per objective: done in the quest's color, missed in red */
defineProps<{ objectives: QuestObjective[] }>()
const stepsText = useQuestSteps()
</script>

<style scoped>
.steps {
  display: flex;
  gap: 4px;
}
.steps i {
  flex: 1;
  max-width: 26px;
  height: 7px;
  background: color-mix(in srgb, currentColor 25%, transparent);
  border-radius: 4px;
}
.steps .on {
  background: var(--c);
}
.steps .missed {
  background: rgb(var(--v-theme-error));
}
</style>
