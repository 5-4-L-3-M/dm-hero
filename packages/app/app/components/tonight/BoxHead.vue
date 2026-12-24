<template>
  <div class="bhead">
    <v-icon class="bhead__drag" size="18" :title="$t('tonight.drag')">mdi-drag-vertical</v-icon>
    <v-icon size="20" class="bhead__icon">{{ look.icon }}</v-icon>
    <input
      v-if="renaming"
      ref="nameBox"
      :value="title"
      class="bare bhead__rename"
      maxlength="80"
      :aria-label="$t('tonight.rename')"
      @keydown.enter="($event.target as HTMLInputElement).blur()"
      @keydown.esc="renaming = false"
      @blur="rename(($event.target as HTMLInputElement).value)"
    />
    <button v-else type="button" class="bare bhead__title" @click="emit('title')">{{ title }}</button>
    <span v-if="count !== null" class="bhead__count">{{ count }}</span>
    <v-spacer />
    <slot />
    <v-menu>
      <template #activator="{ props: menu }">
        <v-btn v-bind="menu" icon="mdi-dots-vertical" size="x-small" variant="text" :aria-label="$t('tonight.boxMenu', { name: title })" />
      </template>
      <v-list density="compact">
        <v-list-item prepend-icon="mdi-pencil" :title="$t('tonight.rename')" @click="startRename" />
        <v-list-item v-if="block.kind !== 'text'" prepend-icon="mdi-text-box-plus-outline" :title="$t('tonight.addNote')" @click="emit('write')" />
        <v-list-item :prepend-icon="block.side ? 'mdi-arrow-left' : 'mdi-arrow-right'" :title="block.side ? $t('tonight.toMain') : $t('tonight.toSide')" @click="store.change(block.id, { side: !block.side, sort_order: 999 })" />
        <div class="bhead__colors">
          <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare bhead__color" :style="{ background: c }" :aria-label="c" @click="store.change(block.id, { color: c })" />
        </div>
        <v-list-item prepend-icon="mdi-delete-outline" :title="$t('tonight.removeBox')" @click="emit('remove')" />
      </v-list>
    </v-menu>
    <v-btn :icon="block.collapsed ? 'mdi-chevron-down' : 'mdi-chevron-up'" size="x-small" variant="text" :aria-label="block.collapsed ? $t('tonight.open') : $t('tonight.fold')" @click="store.change(block.id, { collapsed: !block.collapsed })" />
  </div>
</template>

<script setup lang="ts">
import { BOX_COLORS, boxLook } from '~/utils/tonight'
import type { TonightBlock } from '~~/types/tonight'

/** The top of a box: drag it, rename it, everything else in one menu */
const props = defineProps<{ block: TonightBlock, /** What it's called until the DM renames it */ name?: string }>()
const emit = defineEmits<{ title: [], write: [], remove: [] }>()
const store = useTonightStore()
const world = useWorldStore()
const { t } = useI18n()
const look = computed(() => boxLook(props.block))
const title = computed(() => props.block.title ?? props.name ?? t(`tonight.boxes.${look.value.name}`))
const count = computed(() => {
  switch (props.block.kind) {
    // Scenes in the wide column show as pictures, nothing to count
    case 'scenes': return props.block.side ? store.scenesOf(props.block.id).filter(b => !b.skipped).length || null : null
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
</script>

<style scoped>
.bhead {
  display: flex;
  position: relative;
  gap: 7px;
  align-items: center;
  min-height: 40px;
}
.bhead .v-btn {
  opacity: 0;
}
.bhead:hover .v-btn,
.bhead .v-btn:focus-visible,
.bhead .v-btn[aria-expanded='true'] {
  opacity: 1;
}
.bhead__drag {
  position: absolute;
  left: -18px;
  cursor: grab;
  opacity: 0;
}
.bhead:hover .bhead__drag {
  opacity: 0.8;
}
.bhead__icon {
  color: var(--tint);
}
.bhead__title,
.bhead__rename {
  flex: 0 1 auto;
  min-width: 0;
  text-align: left;
  font-size: 16px;
  color: color-mix(in srgb, var(--tint) 72%, rgb(var(--v-theme-on-surface)));
  font-weight: 700;
  cursor: pointer;
}
.bhead__rename {
  padding: 2px 6px;
  outline: 1px solid var(--tint);
  border-radius: 4px;
  cursor: text;
}
.bhead__count {
  padding: 0 8px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 700;
  background: color-mix(in srgb, var(--tint) 22%, transparent);
}
.bhead__colors {
  display: flex;
  gap: 6px;
  padding: 8px 16px;
}
.bhead__color {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  cursor: pointer;
}
</style>
