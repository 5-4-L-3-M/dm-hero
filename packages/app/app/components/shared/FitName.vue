<template>
  <span ref="box" class="fit" :title="short ? name : undefined">
    <span ref="full" class="fit__full" aria-hidden="true">{{ name }}</span>
    <span class="fit__shown">{{ short ? firstName(name) : name }}</span>
  </span>
</template>

<script setup lang="ts">
import { firstName } from '~~/types/names'

/** The whole name while it fits, the first name when it doesn't. Takes the room its row has left. */
const props = defineProps<{ name: string }>()
const box = ref<HTMLElement | null>(null)
const full = ref<HTMLElement | null>(null)
const short = ref(false)
function measure() {
  if (box.value?.clientWidth && full.value) short.value = full.value.offsetWidth > box.value.clientWidth
}
let watcher: ResizeObserver | null = null
onMounted(() => {
  watcher = new ResizeObserver(measure)
  // The name's own width changes too, once the font has loaded
  if (box.value) watcher.observe(box.value)
  if (full.value) watcher.observe(full.value)
})
onBeforeUnmount(() => watcher?.disconnect())
watch(() => props.name, measure, { flush: 'post' })
</script>

<style scoped>
.fit {
  position: relative;
  display: block;
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
}
.fit__full {
  position: absolute;
  visibility: hidden;
  white-space: nowrap;
}
.fit__shown {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
