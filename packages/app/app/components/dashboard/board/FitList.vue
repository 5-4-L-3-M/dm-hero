<template>
  <div ref="box" class="fit-list" :class="{ 'fit-list--full': card.full }">
    <div v-for="(item, i) in shown" :key="keyOf(item)" class="fit-list__row" :style="{ [card.full ? 'minHeight' : 'height']: `${high(item)}px` }"><slot :item="item" :index="i" /></div>
  </div>
</template>

<script setup lang="ts" generic="T">
/** Rows, as many as fit; the frame's "Show all" has the rest. `row` is their height, or what works it out. */
const props = defineProps<{ items: T[], row: number | ((item: T) => number), keyOf: (item: T) => string | number }>()
const card = useBoardCard()
const box = ref<HTMLElement | null>(null)
const { height } = useFit(box, 1)
const high = (item: T) => (typeof props.row === 'number' ? props.row : props.row(item))
const shown = computed(() => {
  if (card.full) return props.items
  let left = height.value
  const cut = props.items.findIndex((item) => {
    left -= high(item)
    return left < 0
  })
  return props.items.slice(0, cut < 0 ? undefined : Math.max(1, cut))
})
watchEffect(() => {
  card.hidden = props.items.length - shown.value.length
})
</script>

<style scoped>
.fit-list {
  flex: 1;
  min-height: 0;
  overflow: clip;
}
.fit-list--full {
  overflow: visible;
}
.fit-list__row {
  display: flex;
  align-items: center;
}
</style>
