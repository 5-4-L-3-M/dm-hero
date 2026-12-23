<template>
  <div>
    <draggable :model-value="scenes" item-key="id" group="tonight-scenes" handle=".tscene__drag" :animation="150" class="tscenes" @change="dropped">
      <template #item="{ element, index }">
        <TonightScene :beat="element" :number="index + 1" :up-next="element.id === plan.upNext.value?.id" @played="play.played(element)" @take-off="play.takeOff(element)" @edit="editing = element" />
      </template>
    </draggable>
    <div v-if="!scenes.length" class="text-body-small text-medium-emphasis py-1">{{ $t('tonight.scenes.empty') }}</div>
    <input v-model="title" class="bare tscenes__add" :placeholder="$t('tonight.scenes.add')" maxlength="200" @keydown.enter="add" />

    <StoryBeatDialog :model-value="!!editing" :beat="editing" @update:model-value="editing = null" />
    <v-snackbar v-model="play.undoOpen.value" :timeout="8000" location="bottom">
      {{ $t('tonight.scenes.off', { title: play.last.value?.title ?? '' }) }}
      <template #actions><v-btn color="primary" variant="text" @click="play.undo">{{ $t('story.run.undo') }}</v-btn></template>
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import StoryBeatDialog from '~/components/story/StoryBeatDialog.vue'
import type { StoryBeat } from '~~/types/story'
import type { TonightBlock } from '~~/types/tonight'

/** A list of scenes in session order. Drag to reorder or into another list; nothing else moves. */
const props = defineProps<{ block: TonightBlock }>()
const store = useTonightStore()
const story = useStoryBoardStore()
const plan = useSessionPlan()
const play = usePlayScene()
const editing = ref<StoryBeat | null>(null)
const title = ref('')
const scenes = computed(() => store.scenesOf(props.block.id))

function dropped(e: { added?: { element: StoryBeat, newIndex: number }, moved?: { element: StoryBeat, newIndex: number } }) {
  const hit = e.added ?? e.moved
  if (!hit) return
  const ids = scenes.value.map(b => b.id).filter(id => id !== hit.element.id)
  ids.splice(hit.newIndex, 0, hit.element.id)
  store.placeScene(hit.element.id, props.block.id, ids)
}
async function add() {
  const name = title.value.trim()
  if (!name) return
  title.value = ''
  const beat = await story.addBeat({ title: name, status: 'ready', in_tray: true })
  await store.placeScene(beat.id, props.block.id, [...scenes.value.map(b => b.id).filter(id => id !== beat.id), beat.id])
}
</script>

<style scoped>
.tscenes {
  min-height: 12px;
}
.tscenes__add {
  width: 100%;
  margin-top: 4px;
  padding: 6px 10px;
  font-size: 14px;
  border-radius: 8px;
}
.tscenes__add:hover,
.tscenes__add:focus {
  background: rgba(var(--v-theme-on-surface), 0.05);
  outline: none;
}
</style>
