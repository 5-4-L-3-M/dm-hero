<template>
  <img v-if="picture" :src="`/uploads/${picture}`" alt="" class="tabpic" :style="{ width: `${size}px`, height: `${size}px` }" />
  <SharedEntityIcon v-else :id="id" :type="type" :size="size - 4" />
</template>

<script setup lang="ts">
/** A tab's face: the entry's picture, or the icon of its kind */
const props = defineProps<{ id: number, type: string, size: number }>()
const story = useStoryBoardStore()
const picture = computed(() => story.entityById(props.id)?.image_url ?? null)
</script>

<style scoped>
.tabpic {
  flex: none;
  object-fit: cover;
  object-position: 50% 15%;
  border-radius: 7px;
}
</style>
