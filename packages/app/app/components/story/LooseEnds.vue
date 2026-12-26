<template>
  <div class="loose">
    <section>
      <h2 style="--c: #d4a574"><v-icon size="23">mdi-vector-polyline</v-icon>{{ $t('story.looseEnds.title') }}<em v-if="story.looseEnds.length">{{ story.looseEnds.length }}</em><small>{{ $t('story.looseEnds.hint') }}</small></h2>
      <StorySparks loose :beats="story.looseEnds" @edit="edit" @make-story="makeStory" />
    </section>
    <section>
      <h2 style="--c: #4f8fe0"><v-icon size="23">mdi-help-rhombus-outline</v-icon>{{ $t('tonight.boxes.decisions') }}<em v-if="world.waiting.length">{{ world.waiting.length }}</em><small>{{ $t('story.looseEnds.decideHint') }}</small></h2>
      <WorldDecisions wide />
    </section>
    <section>
      <h2 style="--c: #3fa777"><v-icon size="23">mdi-sprout</v-icon>{{ $t('tonight.boxes.harvest') }}<em v-if="world.fresh.length">{{ world.fresh.length }}</em><small>{{ $t('story.looseEnds.madeUpHint') }}</small></h2>
      <WorldHarvest wide />
    </section>
    <StoryBeatDialog v-model="open" :beat="editing" />
  </div>
</template>

<script setup lang="ts">
import StoryBeatDialog from './StoryBeatDialog.vue'
import type { StoryBeat } from '~~/types/story'

/** Everything left hanging: what happened and still needs an answer, questions to settle, and what was made up at the table */
const story = useStoryBoardStore()
const world = useWorldStore()
const open = ref(false)
const editing = ref<StoryBeat | null>(null)
function edit(b: StoryBeat) {
  editing.value = b
  open.value = true
}
async function makeStory(b: StoryBeat) {
  const c = await story.addCluster({ title: b.title, stage: 'wall', location_id: b.location_id, side: true })
  await story.updateBeat(b.id, { cluster_id: c.id })
}
</script>

<style scoped>
.loose {
  display: grid;
  gap: 30px;
  padding-bottom: 30px;
}
h2 {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 9px;
  align-items: center;
  margin-bottom: 12px;
  font-size: 19px;
  color: color-mix(in srgb, var(--c) 78%, rgb(var(--v-theme-on-surface)));
}
h2 em,
h2 small {
  font-size: 14px;
  font-style: normal;
  font-weight: 400;
  color: rgb(var(--v-theme-on-surface));
  opacity: 0.7;
}
</style>
