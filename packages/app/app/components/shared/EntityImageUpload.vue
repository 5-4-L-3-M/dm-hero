<template>
  <!-- The picture itself, with small round tools on it -->
  <div class="shot">
    <button type="button" class="bare shot__view" :aria-label="imageUrl ? entityName : $t(`${group}.uploadImage`)" @click="imageUrl ? $emit('preview-image', `/uploads/${imageUrl}`, entityName) : $emit('upload')">
      <img v-if="imageUrl" :key="imageUrl" :src="`/uploads/${imageUrl}`" alt="" :class="{ 'shot__img--busy': busy }" />
      <v-icon v-else-if="!busy" :icon="defaultIcon" size="64" class="shot__none" />
    </button>
    <v-progress-circular v-if="uploading || generating" indeterminate color="primary" size="56" width="6" class="shot__wait" />
    <div class="shot__tools">
      <button v-for="tool in tools" :key="tool.key" type="button" class="bare shot__tool" :class="{ 'shot__tool--off': tool.off }" :aria-label="tool.label" :aria-disabled="tool.off" @click="run(tool)">
        <v-icon size="19" :color="tool.key === 'delete' ? 'error' : undefined">{{ tool.icon }}</v-icon>
        <v-tooltip activator="parent" location="bottom" max-width="260">{{ tool.why || tool.label }}</v-tooltip>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  imageUrl?: string | null
  entityName: string
  entityType: 'NPC' | 'Faction' | 'Item' | 'Location' | 'Lore' | 'Player'
  uploading?: boolean
  generating?: boolean
  deleting?: boolean
  hasApiKey?: boolean
  generateDisabled?: boolean
  generateDisabledReason?: string
  defaultIcon?: string
}

const props = withDefaults(defineProps<Props>(), {
  imageUrl: null,
  uploading: false,
  generating: false,
  deleting: false,
  hasApiKey: false,
  generateDisabled: false,
  generateDisabledReason: '',
  defaultIcon: 'mdi-image',
})

const emit = defineEmits<{
  'preview-image': [imagePath: string, entityName: string]
  'upload': []
  'generate': []
  'download': []
  'delete': []
}>()

const { t } = useI18n()
const GROUPS = { NPC: 'npcs', Faction: 'factions', Item: 'items', Location: 'locations', Lore: 'lore', Player: 'players' } as const
const group = computed(() => GROUPS[props.entityType])
const busy = computed(() => props.uploading || props.generating || props.deleting)

interface Tool { key: 'upload' | 'generate' | 'download' | 'delete', icon: string, label: string, off: boolean, why?: string }
const tools = computed<Tool[]>(() => {
  const name = (what: string) => t(`${group.value}.${what}Image`)
  const all: Tool[] = [
    { key: 'upload', icon: 'mdi-camera', label: name(props.imageUrl ? 'change' : 'upload'), off: busy.value },
    { key: 'generate', icon: 'mdi-auto-fix', label: name('generate'), off: busy.value || props.generateDisabled, why: props.hasApiKey ? props.generateDisabledReason : t('common.imageAiHint') },
  ]
  if (props.imageUrl) {
    all.push({ key: 'download', icon: 'mdi-download', label: t('common.download'), off: busy.value })
    all.push({ key: 'delete', icon: 'mdi-delete-outline', label: name('delete'), off: busy.value })
  }
  return all
})
function run(tool: Tool) {
  if (tool.off) return
  if (tool.key === 'upload') emit('upload')
  else if (tool.key === 'generate') emit('generate')
  else if (tool.key === 'download') emit('download')
  else emit('delete')
}
</script>

<style scoped>
.shot {
  position: relative;
  overflow: hidden;
  aspect-ratio: 0.8;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border-radius: 14px;
}
.shot__view {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  cursor: pointer;
}
.shot__view img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.shot__img--busy {
  filter: blur(4px);
  opacity: 0.5;
}
.shot__none {
  opacity: 0.35;
}
.shot__wait {
  position: absolute;
  top: calc(50% - 28px);
  left: calc(50% - 28px);
}
.shot__tools {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  padding: 24px 6px 10px;
  pointer-events: none;
  background: linear-gradient(transparent, rgba(12, 13, 20, 0.55));
}
.shot__tool {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  color: #fff;
  pointer-events: auto;
  cursor: pointer;
  background: rgba(18, 19, 28, 0.78);
  border-radius: 50%;
}
.shot__tool:hover {
  background: rgba(18, 19, 28, 0.95);
}
.shot__tool:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.shot__tool--off > .v-icon {
  opacity: 0.4;
}
@media (max-width: 760px) {
  .shot__tools {
    gap: 4px;
    padding: 4px;
  }
  .shot__tool {
    width: 26px;
    height: 26px;
  }
}
</style>
