<template>
  <div ref="box" class="fit-list" :class="{ 'fit-list--full': card.full }" :style="{ '--row': `${row}px` }">
    <div v-for="(item, i) in shown" :key="keyOf(item)" class="fit-list__row"><slot :item="item" :index="i" /></div>
  </div>
</template>

<script setup lang="ts" generic="T">
/** Rows of the same height, as many as fit; the frame's "Show all" has the rest. */
const props = defineProps<{ items: T[], row: number, keyOf: (item: T) => string | number }>()
const card = useBoardCard()
const box = ref<HTMLElement | null>(null)
const { count } = useFit(box, props.row)
const shown = computed(() => (card.full ? props.items : props.items.slice(0, count.value)))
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
  height: var(--row);
  display: flex;
  align-items: center;
}
</style>
