<template>
  <v-sheet border rounded="lg" class="tbox" :style="{ '--tint': color }">
    <header class="tbox__head">
      <v-icon class="tbox__drag" size="18" :title="$t('tonight.drag')">mdi-drag-vertical</v-icon>
      <v-icon size="20" class="tbox__icon">{{ look.icon }}</v-icon>
      <input
        v-if="renaming"
        ref="nameBox"
        :value="title"
        class="bare tbox__rename"
        maxlength="80"
        :aria-label="$t('tonight.rename')"
        @keydown.enter="($event.target as HTMLInputElement).blur()"
        @keydown.esc="renaming = false"
        @blur="rename(($event.target as HTMLInputElement).value)"
      />
      <button v-else type="button" class="bare tbox__title" @click="store.change(block.id, { collapsed: !block.collapsed })">{{ title }}</button>
      <span v-if="count !== null" class="tbox__count">{{ count }}</span>
      <v-menu>
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-dots-vertical" size="x-small" variant="text" :aria-label="$t('tonight.boxMenu', { name: title })" />
        </template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-pencil" :title="$t('tonight.rename')" @click="startRename" />
          <v-list-item v-if="block.kind !== 'text'" prepend-icon="mdi-text-box-plus-outline" :title="$t('tonight.addNote')" @click="write" />
          <v-list-item :prepend-icon="block.side ? 'mdi-arrow-left' : 'mdi-arrow-right'" :title="block.side ? $t('tonight.toMain') : $t('tonight.toSide')" @click="store.change(block.id, { side: !block.side, sort_order: 999 })" />
          <div class="tbox__colors">
            <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare tbox__color" :style="{ background: c }" :aria-label="c" @click="store.change(block.id, { color: c })" />
          </div>
          <v-list-item prepend-icon="mdi-delete-outline" :title="$t('tonight.removeBox')" @click="emit('remove', block)" />
        </v-list>
      </v-menu>
      <v-btn :icon="block.collapsed ? 'mdi-chevron-down' : 'mdi-chevron-up'" size="x-small" variant="text" :aria-label="block.collapsed ? $t('tonight.open') : $t('tonight.fold')" @click="store.change(block.id, { collapsed: !block.collapsed })" />
    </header>

    <div v-if="!block.collapsed" class="tbox__body">
      <!-- The DM's own words: click to write -->
      <div v-if="writing" class="mb-2">
        <SharedTextArea v-model="draft" auto-grow rows="3" variant="outlined" density="compact" hide-details autofocus @keydown.esc.stop="writing = false" />
        <div class="d-flex justify-end ga-2 mt-2">
          <v-btn size="small" variant="text" @click="writing = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn size="small" variant="flat" color="primary" @click="saveText">{{ $t('common.save') }}</v-btn>
        </div>
      </div>
      <div v-else-if="block.body" class="tbox__text">
        <SharedFormattedText :text="block.body" />
        <v-btn icon="mdi-pencil" size="x-small" variant="text" class="tbox__pen" :aria-label="$t('common.edit')" @click="write" />
      </div>
      <button v-else-if="block.kind === 'text'" type="button" class="bare tbox__blank" @click="write">{{ $t('tonight.clickToWrite') }}</button>

      <TonightChampions v-if="block.kind === 'champions'" />
      <TonightScenes v-else-if="block.kind === 'scenes'" :block="block" />
      <TonightPeople v-else-if="block.kind === 'people'" />
      <TonightPlaces v-else-if="block.kind === 'places'" />
      <TonightNotYetList v-else-if="block.kind === 'notyet'" />
      <TonightReady v-else-if="block.kind === 'ready'" :block="block" />
      <StoryClocks v-else-if="block.kind === 'clocks'" dense />
      <TonightRulings v-else-if="block.kind === 'rulings'" />
      <WorldDecisions v-else-if="block.kind === 'decisions'" />
      <WorldHarvest v-else-if="block.kind === 'harvest'" />
    </div>
  </v-sheet>
</template>

<script setup lang="ts">
import StoryClocks from '~/components/story/StoryClocks.vue'
import { BOX_COLORS, boxLook } from '~/utils/tonight'
import type { TonightBlock } from '~~/types/tonight'

/** One box of the Tonight page: rename, colour, fold, move or remove it, and write in it. */
const props = defineProps<{ block: TonightBlock }>()
const emit = defineEmits<{ remove: [block: TonightBlock] }>()
const store = useTonightStore()
const { t } = useI18n()

const look = computed(() => boxLook(props.block))
const color = computed(() => props.block.color ?? look.value.color)
const title = computed(() => props.block.title ?? t(`tonight.boxes.${look.value.name}`))
const world = useWorldStore()
const count = computed(() => {
  switch (props.block.kind) {
    case 'scenes': return store.scenesOf(props.block.id).filter(b => !b.skipped).length
    case 'decisions': return world.waiting.length || null
    case 'harvest': return world.fresh.length || null
    default: return null
  }
})

const renaming = ref(false)
const nameBox = ref<HTMLInputElement | null>(null)
async function startRename() {
  // After the menu has given the focus back
  await new Promise(r => setTimeout(r, 200))
  renaming.value = true
  await nextTick()
  nameBox.value?.select()
}
function rename(value: string) {
  if (!renaming.value) return
  renaming.value = false
  if (value.trim() !== title.value) store.change(props.block.id, { title: value.trim() })
}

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
</script>

<style scoped>
.tbox {
  border-top: 3px solid var(--tint) !important;
  overflow: hidden;
}
.tbox__head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px 6px 4px;
}
.tbox__drag {
  cursor: grab;
  opacity: 0.35;
}
.tbox__head:hover .tbox__drag {
  opacity: 0.8;
}
.tbox__icon {
  color: var(--tint);
}
.tbox__title,
.tbox__rename {
  flex: 1;
  min-width: 0;
  text-align: left;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
}
.tbox__rename {
  padding: 2px 6px;
  outline: 1px solid var(--tint);
  border-radius: 4px;
  cursor: text;
}
.tbox__count {
  padding: 0 8px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 700;
  background: color-mix(in srgb, var(--tint) 22%, transparent);
}
.tbox__colors {
  display: flex;
  gap: 6px;
  padding: 8px 16px;
}
.tbox__color {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  cursor: pointer;
}
.tbox__body {
  padding: 2px 12px 12px;
}
.tbox__text {
  position: relative;
  padding-right: 24px;
  margin-bottom: 8px;
  font-size: 14px;
  line-height: 1.5;
}
.tbox__pen {
  position: absolute;
  top: -4px;
  right: -6px;
  opacity: 0.5;
}
.tbox__text:hover .tbox__pen,
.tbox__pen:focus-visible {
  opacity: 1;
}
.tbox__blank {
  width: 100%;
  padding: 10px;
  text-align: left;
  opacity: 0.6;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 8px;
  cursor: text;
}
</style>
