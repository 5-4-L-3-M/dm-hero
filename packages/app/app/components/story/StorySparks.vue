<template>
  <div class="notes">
    <input v-model="fresh" class="bare notes__add" :placeholder="$t(loose ? 'story.looseEnds.add' : 'story.sparks.add')" maxlength="200" @keydown.enter="add" />
    <article
      v-for="b in beats"
      :key="b.id"
      class="note"
      :class="{ 'note--loose': loose, 'note--drag': drag?.kind === 'scene' && drag.id === b.id }"
      :style="{ '--k': tone(BEAT_KIND_COLORS[b.kind]) }"
      draggable="true"
      @dragstart="drag = { kind: 'scene', id: b.id }"
      @dragend="drag = null"
    >
      <button type="button" class="bare note__open" :aria-expanded="opened === b.id" @click="opened = opened === b.id ? null : b.id">
        <StoryKind :kind="b.kind" />
        <span class="note__title">{{ b.title }}</span>
      </button>
      <SharedFormattedText v-if="opened === b.id && b.body" :text="b.body" class="note__body" />
      <div class="note__foot">
        <span class="note__faces"><StoryFace v-for="e in facesOf(b)" :key="e.id" :entity="e" :size="30" /></span>
        <v-menu :close-on-content-click="false" @update:model-value="search = ''">
          <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare note__act" :aria-label="$t('story.wall.intoStory')"><v-icon size="18">mdi-image-plus-outline</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.wall.intoStory') }}</v-tooltip></button></template>
          <v-card width="280" border elevation="8">
            <v-text-field v-model="search" density="compact" variant="plain" prepend-inner-icon="mdi-magnify" hide-details autofocus class="px-3" :placeholder="$t('common.search')" />
            <v-list density="compact" max-height="300" class="py-1">
              <v-list-item v-for="c in matches" :key="c.id" :title="c.title" @click="store.updateBeat(b.id, { cluster_id: c.id })">
                <template #prepend><v-avatar size="30" rounded="md" class="mr-3" color="surface-variant"><v-img v-if="tileOf(c)?.image" :src="`/uploads/${tileOf(c)!.image}`" cover /></v-avatar></template>
              </v-list-item>
              <v-divider />
              <v-list-item prepend-icon="mdi-plus" :title="$t('story.wall.newFrom')" @click="$emit('make-story', b)" />
            </v-list>
          </v-card>
        </v-menu>
        <button type="button" class="bare note__act" :class="{ 'note__act--on': b.tray_order !== null }" :aria-pressed="b.tray_order !== null" :aria-label="$t('story.tray.add')" @click="store.updateBeat(b.id, { in_tray: b.tray_order === null })"><v-icon size="18">mdi-weather-night</v-icon><v-tooltip activator="parent" location="top">{{ b.tray_order === null ? $t('story.tray.add') : $t('story.tray.remove') }}</v-tooltip></button>
        <button type="button" class="bare note__act" :aria-label="$t('common.edit')" @click="$emit('edit', b)"><v-icon size="18">mdi-pencil</v-icon><v-tooltip activator="parent" location="top">{{ $t('common.edit') }}</v-tooltip></button>
        <button v-if="loose" type="button" class="bare note__act" :aria-label="$t('story.looseEnds.answered')" @click="store.updateBeat(b.id, { archived: true })"><v-icon size="18">mdi-check</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.looseEnds.answered') }}</v-tooltip></button>
        <button type="button" class="bare note__act note__act--swap" :aria-label="$t(loose ? 'story.looseEnds.toIdeas' : 'story.looseEnds.toLoose')" @click="store.updateBeat(b.id, { loose: !loose })"><v-icon size="18">mdi-swap-horizontal</v-icon><v-tooltip activator="parent" location="top">{{ $t(loose ? 'story.looseEnds.toIdeas' : 'story.looseEnds.toLoose') }}</v-tooltip></button>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { BEAT_KIND_COLORS, type StoryBeat } from '~~/types/story'

/** Loose cards: ideas (dashed), or what already happened and still needs an answer. Click to read, drag onto a story, one click moves it to the other list. */
const props = defineProps<{ beats: StoryBeat[], loose?: boolean }>()
defineEmits<{ 'edit': [beat: StoryBeat], 'make-story': [beat: StoryBeat] }>()
const store = useStoryBoardStore()
const tone = useThemeTone()
const { tileOf } = useStoryTiles()
const drag = useStoryDrag()
const opened = ref<number | null>(null)
const fresh = ref('')
const search = ref('')
const matches = computed(() => store.clusters.filter(c => tileOf(c)?.stage !== 'done' && c.title.toLowerCase().includes(search.value.trim().toLowerCase())))
const facesOf = (b: StoryBeat) => b.entities.filter(e => e.type === 'NPC' || e.type === 'Player').slice(0, 4).map(e => store.entityById(e.id) ?? e)
async function add() {
  const title = fresh.value.trim()
  fresh.value = ''
  if (title) await store.addBeat({ title, kind: 'hook', loose: props.loose })
}
</script>

<style scoped>
.notes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
  align-items: start;
}
.notes__add,
.note {
  min-height: 128px;
  border: 1.5px dashed color-mix(in srgb, var(--k, #8a8f98) 60%, transparent);
  border-radius: 14px;
}
.notes__add {
  padding: 10px 16px;
  font-size: 15px;
}
.notes__add:focus {
  border-color: rgb(var(--v-theme-primary));
  outline: none;
}
.note {
  display: flex;
  flex-direction: column;
  padding: 12px 10px 8px 14px;
  cursor: grab;
  background: color-mix(in srgb, var(--k) 13%, rgb(var(--v-theme-surface)));
}
.note--loose {
  border: 0;
  border-top: 3px solid var(--k);
  background: rgb(var(--v-theme-surface));
}
.note:hover {
  background: color-mix(in srgb, var(--k) 20%, rgb(var(--v-theme-surface)));
}
.note--drag {
  opacity: 0.4;
}
.note__open {
  display: flex;
  flex-direction: column;
  flex: 1;
  gap: 7px;
  align-items: flex-start;
  width: 100%;
  text-align: left;
  cursor: pointer;
}
.note__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
}
.note__body {
  margin-top: 8px;
  font-size: 14px;
}
.note__foot {
  display: flex;
  align-items: center;
  min-height: 32px;
  margin-top: 6px;
}
.note__faces {
  display: flex;
  flex: 1;
}
.note__faces > * + * {
  margin-left: -8px;
}
.note__act {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  cursor: pointer;
  border-radius: 50%;
  opacity: 0;
}
.note:hover .note__act,
.note:focus-within .note__act,
.note__act--swap,
.note__act--on {
  opacity: 0.7;
}
.note__act:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
  opacity: 1 !important;
}
.note__act--on {
  color: rgb(var(--v-theme-primary));
}
@media (hover: none) {
  .note__act {
    opacity: 0.7;
  }
}
</style>
