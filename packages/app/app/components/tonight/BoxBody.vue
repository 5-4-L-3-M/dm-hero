<template>
  <div>
    <!-- The DM's own words: click to write -->
    <div v-if="writing" class="mb-2">
      <SharedTextArea v-model="draft" auto-grow rows="3" variant="outlined" density="compact" hide-details autofocus @keydown.esc.stop="writing = false" />
      <div class="d-flex justify-end ga-2 mt-2">
        <v-btn size="small" variant="text" @click="writing = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn size="small" variant="flat" color="primary" @click="saveText">{{ $t('common.save') }}</v-btn>
      </div>
    </div>
    <div v-else-if="block.body" class="bbody__text">
      <SharedFormattedText :text="block.body" />
      <v-btn icon="mdi-pencil" size="x-small" variant="text" class="bbody__pen" :aria-label="$t('common.edit')" @click="write" />
    </div>
    <button v-else-if="block.kind === 'text'" type="button" class="bare bbody__blank" @click="write">{{ $t('tonight.clickToWrite') }}</button>

    <template v-if="wordsOnly" />
    <TonightChampions v-else-if="block.kind === 'champions'" />
    <TonightScenes v-else-if="block.kind === 'scenes'" :block="block" />
    <TonightPeople v-else-if="block.kind === 'people'" />
    <TonightPlaces v-else-if="block.kind === 'places'" />
    <TonightNotYetList v-else-if="block.kind === 'notyet'" />
    <StoryClocks v-else-if="block.kind === 'clocks'" dense untitled everything />
    <TonightRulings v-else-if="block.kind === 'rulings'" />
    <WorldDecisions v-else-if="block.kind === 'decisions'" />
    <WorldHarvest v-else-if="block.kind === 'harvest'" />
  </div>
</template>

<script setup lang="ts">
import StoryClocks from '~/components/story/StoryClocks.vue'
import type { TonightBlock } from '~~/types/tonight'

/** What's in a box: the DM's own words, then what fills itself */
const props = defineProps<{ block: TonightBlock, /** Only the DM's words */ wordsOnly?: boolean }>()
const store = useTonightStore()

const writing = ref(false)
const draft = ref('')
function write() {
  draft.value = props.block.body
  writing.value = true
  if (props.block.collapsed) store.change(props.block.id, { collapsed: false })
}
async function saveText() {
  await store.change(props.block.id, { body: draft.value })
  writing.value = false
}
defineExpose({ write })
</script>

<style scoped>
.bbody__text {
  position: relative;
  padding-right: 24px;
  margin-bottom: 8px;
  font-size: 14px;
  line-height: 1.5;
}
.bbody__pen {
  position: absolute;
  top: -4px;
  right: -6px;
  opacity: 0.5;
}
.bbody__text:hover .bbody__pen,
.bbody__pen:focus-visible {
  opacity: 1;
}
.bbody__blank {
  width: 100%;
  padding: 10px;
  text-align: left;
  opacity: 0.6;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 8px;
  cursor: text;
}
</style>
