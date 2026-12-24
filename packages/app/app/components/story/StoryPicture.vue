<template>
  <v-dialog :model-value="modelValue" max-width="720" scrollable @update:model-value="$emit('update:modelValue', $event)">
    <v-card v-if="cluster && look">
      <v-card-title class="d-flex align-center ga-2">
        {{ $t('story.picture.title') }}<v-spacer />
        <v-btn icon="mdi-close" size="small" variant="text" :aria-label="$t('common.close')" @click="$emit('update:modelValue', false)" />
      </v-card-title>
      <v-card-text>
        <div v-if="look.image" class="d-flex align-center ga-4 mb-4">
          <!-- The whole picture: click what should stay in view -->
          <button type="button" class="bare whole" :aria-label="$t('story.picture.focus')" @click="focus">
            <img :src="`/uploads/${look.image}`" alt="" />
            <span class="whole__dot" :style="{ left: look.focus.split(' ')[0], top: look.focus.split(' ')[1] }" />
          </button>
          <span class="shown"><img :src="`/uploads/${look.image}`" alt="" :style="{ objectPosition: look.focus }" /></span>
          <span class="text-body-medium text-medium-emphasis">{{ $t('story.picture.focus') }}</span>
        </div>
        <div class="d-flex align-center ga-2 mb-3">
          <v-text-field v-model="search" density="compact" variant="outlined" hide-details prepend-inner-icon="mdi-magnify" :placeholder="$t('story.picture.search')" />
          <v-btn variant="tonal" prepend-icon="mdi-upload" :loading="uploading" @click="file?.click()">{{ $t('story.picture.upload') }}</v-btn>
          <v-btn v-if="cluster.image_url" variant="text" prepend-icon="mdi-auto-fix" @click="pick(null)">{{ $t('story.picture.auto') }}</v-btn>
          <input ref="file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden @change="upload" />
        </div>
        <div class="choices">
          <button v-for="e in choices" :key="e.id" type="button" class="bare choice" :class="{ 'choice--on': e.image_url === look.image }" @click="pick(e.image_url!)">
            <img :src="`/uploads/${e.image_url}`" alt="" loading="lazy" /><span>{{ e.name }}</span>
          </button>
        </div>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { StoryCluster } from '~~/types/story'

/** Choose the picture on a story: from who and what is in it, anything else in the campaign, or a file. */
const props = defineProps<{ modelValue: boolean, cluster: StoryCluster | null }>()
defineEmits<{ 'update:modelValue': [open: boolean] }>()
const store = useStoryBoardStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const { tileOf } = useStoryTiles()
const look = computed(() => (props.cluster ? tileOf(props.cluster) : undefined))
const search = ref('')
watch(() => props.modelValue, () => (search.value = ''))
const choices = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (q) return store.entities.filter(e => e.image_url && e.name.toLowerCase().includes(q)).slice(0, 60)
  return look.value?.options.slice(0, 24) ?? []
})
async function change(changes: Partial<StoryCluster>) {
  await store.updateCluster(props.cluster!.id, changes).catch(() => snackbar.error(t('story.picture.saveError')))
}
const pick = (image_url: string | null) => change({ image_url, image_focus: null })
function focus(e: MouseEvent) {
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const at = (v: number, size: number) => Math.max(0, Math.min(100, Math.round((v / size) * 100)))
  change({ image_focus: `${at(e.clientX - box.left, box.width)} ${at(e.clientY - box.top, box.height)}` })
}
const file = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
async function upload(e: Event) {
  const input = e.target as HTMLInputElement
  const chosen = input.files?.[0]
  input.value = ''
  if (!chosen) return
  uploading.value = true
  try {
    const body = new FormData()
    body.append('image', chosen)
    const res = await $fetch<{ image_url: string }>('/api/documents/upload-image', { method: 'POST', body })
    await pick(res.image_url)
  }
  catch {
    snackbar.error(t('story.picture.saveError'))
  }
  finally {
    uploading.value = false
  }
}
</script>

<style scoped>
.whole {
  position: relative;
  flex: none;
  cursor: crosshair;
}
.whole img {
  display: block;
  max-width: 260px;
  max-height: 190px;
  border-radius: 10px;
}
.whole__dot {
  position: absolute;
  width: 22px;
  height: 22px;
  margin: -11px;
  pointer-events: none;
  border: 3px solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 2px #000a;
}
.shown {
  flex: none;
  width: 150px;
  aspect-ratio: 1.03;
  overflow: hidden;
  border-radius: 14px;
}
.shown img,
.choice img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 22%;
}
.choices {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  gap: 10px;
}
.choice {
  position: relative;
  aspect-ratio: 1.1;
  overflow: hidden;
  cursor: pointer;
  border: 2px solid transparent;
  border-radius: 12px;
}
.choice span {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 14px 8px 5px;
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 600;
  color: #fff;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: linear-gradient(transparent, rgba(12, 13, 20, 0.9));
}
.choice:hover,
.choice--on {
  border-color: rgb(var(--v-theme-primary));
}
</style>
