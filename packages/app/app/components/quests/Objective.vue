<template>
  <div class="obj" :class="{ 'obj--done': objective.done, 'obj--missed': objective.missed }">
    <button type="button" class="bare obj__mark" :aria-label="$t(objective.missed ? 'quests.notMissed' : objective.done ? 'quests.reopen' : 'quests.tick')" @click="$emit('change', objective.missed ? { missed: false } : { done: !objective.done })">
      <v-icon size="22">{{ objective.missed ? 'mdi-close-box-outline' : objective.done ? 'mdi-checkbox-marked' : 'mdi-checkbox-blank-outline' }}</v-icon>
    </button>
    <div class="obj__text">
      <slot><span>{{ objective.text }}</span></slot>
      <!-- Why it was missed, if that's worth keeping -->
      <input v-if="objective.missed" :value="objective.why" class="bare obj__why" maxlength="200" :placeholder="$t('quests.missedWhy')" :aria-label="$t('quests.missedWhy')" @change="$emit('change', { why: ($event.target as HTMLInputElement).value.trim() })" @keydown.enter="($event.target as HTMLElement).blur()" />
    </div>
    <button v-if="!objective.missed" type="button" class="bare obj__miss" :aria-label="$t('quests.miss')" @click="$emit('change', { missed: true, done: false })">
      <v-icon size="19">mdi-close-box-outline</v-icon><v-tooltip activator="parent" location="top">{{ $t('quests.miss') }}</v-tooltip>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { QuestObjective } from '~~/types/story'

/** One thing to do on a quest: open, done, or missed (with a reason) */
defineProps<{ objective: QuestObjective }>()
defineEmits<{ change: [patch: Partial<QuestObjective>] }>()
</script>

<style scoped>
.obj {
  --missed: rgb(var(--v-theme-error));
  display: flex;
  gap: 6px;
  align-items: flex-start;
  padding: 2px 0;
}
.obj__mark,
.obj__miss {
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  cursor: pointer;
  border-radius: 8px;
}
.obj__mark:hover,
.obj__miss:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.obj--missed .obj__mark {
  color: color-mix(in srgb, var(--missed) 75%, rgb(var(--v-theme-on-surface)));
}
.obj__text {
  flex: 1;
  min-width: 0;
  padding-top: 3px;
}
.obj--done .obj__text span,
.obj--missed .obj__text span {
  text-decoration: line-through;
  opacity: 0.65;
}
.obj__why {
  display: block;
  width: 100%;
  padding: 1px 0;
  font-size: 0.875rem;
  color: color-mix(in srgb, var(--missed) 60%, rgb(var(--v-theme-on-surface)));
}
.obj__miss {
  opacity: 0;
}
.obj:hover .obj__miss,
.obj__miss:focus-visible {
  opacity: 0.7;
}
@media (hover: none) {
  .obj__miss {
    opacity: 0.5;
  }
}
</style>
