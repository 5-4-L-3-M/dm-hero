<template>
  <div class="sparks">
    <input v-model="fresh" class="bare sparks__add" :placeholder="$t('story.sparks.add')" maxlength="200" @keydown.enter="add" />
    <article
      v-for="b in beats"
      :key="b.id"
      class="spark"
      :class="{ 'spark--open': opened === b.id, 'spark--drag': drag?.kind === 'scene' && drag.id === b.id }"
      draggable="true"
      @dragstart="drag = { kind: 'scene', id: b.id }"
      @dragend="drag = null"
    >
      <button type="button" class="bare spark__open" :aria-expanded="opened === b.id" @click="opened = opened === b.id ? null : b.id">
        <v-icon size="18" class="spark__icon">{{ BEAT_KIND_ICONS[b.kind] }}</v-icon>
        <span class="spark__title">{{ b.title }}</span>
      </button>
      <SharedFormattedText v-if="opened === b.id && b.body" :text="b.body" class="spark__body" />
      <div class="spark__foot">
        <span class="spark__faces"><StoryFace v-for="e in facesOf(b)" :key="e.id" :entity="e" :size="28" /></span>
        <v-menu :close-on-content-click="false" @update:model-value="search = ''">
          <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare spark__act" :aria-label="$t('story.wall.intoStory')"><v-icon size="18">mdi-image-plus-outline</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.wall.intoStory') }}</v-tooltip></button></template>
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
        <button type="button" class="bare spark__act" :class="{ 'spark__act--on': b.tray_order !== null }" :aria-pressed="b.tray_order !== null" :aria-label="$t('story.tray.add')" @click="store.updateBeat(b.id, { in_tray: b.tray_order === null })"><v-icon size="18">mdi-weather-night</v-icon><v-tooltip activator="parent" location="top">{{ b.tray_order === null ? $t('story.tray.add') : $t('story.tray.remove') }}</v-tooltip></button>
        <button type="button" class="bare spark__act" :aria-label="$t('common.edit')" @click="$emit('edit', b)"><v-icon size="18">mdi-pencil</v-icon></button>
      </div>
    </article>
    <div v-if="!beats.length" class="text-medium-emphasis align-self-center">{{ $t('story.sparks.empty') }}</div>
  </div>
</template>

<script setup lang="ts">
import { BEAT_KIND_ICONS, type StoryBeat } from '~~/types/story'

/** Loose ideas as notes: click to read, drag onto a story (or use the little picture button) when one fits. */
defineProps<{ beats: StoryBeat[] }>()
defineEmits<{ 'edit': [beat: StoryBeat], 'make-story': [beat: StoryBeat] }>()
const store = useStoryBoardStore()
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
  if (title) await store.addBeat({ title, kind: 'hook' })
}
</script>

<style scoped>
.sparks {
  --spark: #e3c04f;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
  align-items: start;
}
.sparks__add,
.spark {
  border: 1.5px dashed color-mix(in srgb, var(--spark) 45%, transparent);
  border-radius: 12px;
}
.sparks__add {
  min-height: 84px;
  padding: 10px 14px;
  font-size: 15px;
}
.sparks__add:focus {
  border-color: var(--spark);
  outline: none;
}
.spark {
  min-height: 84px;
  padding: 10px 12px 8px;
  cursor: grab;
  background: color-mix(in srgb, var(--spark) 13%, rgb(var(--v-theme-surface)));
}
.spark:hover,
.spark--open {
  border-style: solid;
}
.spark--drag {
  opacity: 0.4;
}
.spark__open {
  display: flex;
  gap: 8px;
  width: 100%;
  text-align: left;
  cursor: pointer;
}
.spark__icon {
  margin-top: 2px;
  color: color-mix(in srgb, var(--spark) 75%, rgb(var(--v-theme-on-surface)));
}
.spark__title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.35;
}
.spark--open .spark__title {
  display: block;
}
.spark__body {
  margin-top: 8px;
  font-size: 14px;
}
.spark__foot {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 30px;
  margin-top: 6px;
}
.spark__faces {
  display: flex;
  flex: 1;
}
.spark__faces > * + * {
  margin-left: -7px;
}
.spark__act {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  cursor: pointer;
  border-radius: 50%;
  opacity: 0;
}
.spark:hover .spark__act,
.spark:focus-within .spark__act,
.spark__act--on {
  opacity: 0.75;
}
.spark__act:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
  opacity: 1 !important;
}
.spark__act--on {
  color: rgb(var(--v-theme-primary));
}
@media (hover: none) {
  .spark__act {
    opacity: 0.75;
  }
}
</style>
