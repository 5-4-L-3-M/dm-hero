<template>
  <TransitionGroup ref="grid" tag="div" name="card-out" class="card-grid" :class="{ 'card-grid--packed': packed }">
    <slot />
  </TransitionGroup>
</template>

<script setup lang="ts">
/**
 * Lists of cards: as many per row as fit, each one as tall as its own content.
 * Shorter cards don't stretch and don't leave a hole; the next one moves up.
 */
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
.card-grid > :deep(.card-out-leave-active) {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.card-grid > :deep(.card-out-leave-to) {
  opacity: 0;
  transform: scale(0.94);
}
</style>
