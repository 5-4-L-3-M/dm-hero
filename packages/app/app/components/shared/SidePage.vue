<template>
  <Teleport v-if="shown" to="#side-page"><slot /></Teleport>
</template>

<script setup lang="ts">
import { PAGE_KEY } from '~/stores/entityTabs'

/** Something from the page you're on, shown as a tab in the side panel next to the open entries. */
const props = defineProps<{ title: string, icon: string, color?: string }>()
const open = defineModel<boolean>({ default: false })
const tabs = useEntityTabsStore()
const shown = ref(false)

watch(open, async (on) => {
  if (on) {
    tabs.openPage({ title: props.title, icon: props.icon, color: props.color })
    await nextTick()
    shown.value = true
  }
  else if (shown.value) {
    shown.value = false
    tabs.closePage()
  }
}, { immediate: import.meta.client })
watch(() => [props.title, props.icon, props.color], () => {
  if (open.value) tabs.page = { title: props.title, icon: props.icon, color: props.color }
})
// Its tab was closed, or something else took its place
watch(() => tabs.page, (page) => {
  if (!page) open.value = false
})
onBeforeUnmount(() => {
  if (open.value) tabs.closePage()
})
</script>
