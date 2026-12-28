<template>
  <TransitionGroup ref="grid" tag="div" name="card-out" class="card-grid" :class="{ 'card-grid--packed': packed && !rows, 'card-grid--rows': rows }">
    <slot />
  </TransitionGroup>
</template>

<script setup lang="ts">
/**
 * Lists of cards: as many per row as fit, each one as tall as its own content.
 * Shorter cards don't stretch and don't leave a hole; the next one moves up.
 */
defineProps<{ /** Slim rows instead of cards */ rows?: boolean }>()
const ROW = 4
const grid = ref<{ $el: HTMLElement } | null>(null)
const packed = ref(false)
let sizes: ResizeObserver | null = null
let kids: MutationObserver | null = null

onMounted(() => {
  const el = grid.value?.$el
  if (!el) return
  const gap = parseFloat(getComputedStyle(el).columnGap) || 12
  sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const height = (target as HTMLElement).offsetHeight
      if (height) (target as HTMLElement).style.gridRowEnd = `span ${Math.ceil((height + gap) / ROW)}`
    }
    packed.value = true
  })
  const watchAll = () => {
    for (const child of el.children) sizes!.observe(child)
  }
  watchAll()
  kids = new MutationObserver(watchAll)
  kids.observe(el, { childList: true })
})
onBeforeUnmount(() => {
  sizes?.disconnect()
  kids?.disconnect()
})
</script>

<style scoped>
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
  gap: var(--room);
  align-items: start;
}
.card-grid--packed {
  grid-auto-rows: 4px;
  grid-auto-flow: row dense;
  row-gap: 0;
}
.card-grid--rows {
  grid-template-columns: 1fr;
  gap: 4px;
}
.card-grid--rows > :deep(*) {
  grid-row-end: auto !important;
}
/* A list card as one line: small picture, name, facts and pills beside it, links at the end */
.card-grid--rows > :deep(.lcard) {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 52px;
  padding: 5px 12px 5px 6px;
}
.card-grid--rows :deep(.lcard__top) {
  flex: 1;
  align-items: center;
  min-width: 0;
}
.card-grid--rows :deep(.lcard__pic) {
  flex-basis: 40px;
  width: 40px;
  height: 40px;
  border-radius: 8px;
}
.card-grid--rows :deep(.lcard__main) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  align-items: center;
}
.card-grid--rows :deep(.lcard__name) {
  flex: 0 1 240px;
  font-size: 15px;
}
.card-grid--rows :deep(.lcard__pills) {
  margin: 0;
}
.card-grid--rows :deep(.lcard__text) {
  display: none;
}
.card-grid--rows :deep(.lcard__foot) {
  position: static;
  flex: none;
  margin: 0;
}
.card-grid > :deep(.card-out-leave-active) {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.card-grid > :deep(.card-out-leave-to) {
  opacity: 0;
  transform: scale(0.94);
}
</style>
