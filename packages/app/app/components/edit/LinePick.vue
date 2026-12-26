<template>
  <EditPick v-model="value" :options="lines" :label="$t('story.storyline.label')" pills clearable class="edit-wide">
    <button v-if="hidden" type="button" class="bare more" @click="all = true"><v-icon size="17">mdi-account-star-outline</v-icon>{{ $t('edit.aChampions') }}</button>
  </EditPick>
</template>

<script setup lang="ts">
import { colorCss, storylineColor } from '~~/types/story'

/** Whose storyline it is, in its color. The champions' own lines wait behind one button, unless it is on one. */
const value = defineModel<number | null>({ required: true })
const store = useStoryBoardStore()
const all = ref(false)
const shown = computed(() => store.storylines.filter(l => all.value || l.kind !== 'champion' || l.id === value.value))
const hidden = computed(() => store.storylines.length - shown.value.length)
const lines = computed(() => shown.value.map(l => ({ value: l.id as number | null, label: l.name, raw: colorCss(storylineColor(l)) })))
</script>

<style scoped>
.more {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  min-height: 34px;
  padding: 0 13px;
  font-size: 14.5px;
  cursor: pointer;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.32);
  border-radius: 99px;
  opacity: 0.75;
}
.more:hover {
  opacity: 1;
}
</style>
