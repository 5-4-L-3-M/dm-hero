<template>
  <Teleport v-if="shown" to="#side-page"><slot /></Teleport>
</template>

<script setup lang="ts">
/** Something from the page you're on, shown as a tab in the side panel next to the open entries. */
const props = defineProps<{ title: string, icon: string, color?: string }>()
const open = defineModel<boolean>({ default: false })
const tabs = useEntityTabsStore()
const shown = ref(false)
/** The page of the side panel that is ours; another one may take its place */
const own = Symbol('page')
const page = () => ({ title: props.title, icon: props.icon, color: props.color, own })
const mine = () => tabs.page?.own === own

watch(open, async (on) => {
  if (on) {
    tabs.openPage(page())
    await nextTick()
    shown.value = mine()
  }
  else if (shown.value) {
    shown.value = false
    if (mine()) tabs.closePage()
  }
}, { immediate: import.meta.client })
watch(() => [props.title, props.icon, props.color], () => {
  if (open.value && mine()) tabs.page = page()
})
// Its tab was closed, or something else took its place
watch(() => tabs.page, () => {
  if (open.value && !mine()) open.value = false
})
onBeforeUnmount(() => {
  if (open.value && mine()) tabs.closePage()
})
</script>
