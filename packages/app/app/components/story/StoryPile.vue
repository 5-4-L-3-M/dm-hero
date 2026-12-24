<template>
  <button
    type="button"
    class="bare pile"
    :class="{ 'pile--open': open, 'pile--into': over }"
    :style="{ '--pile': tone(color) }"
    :aria-expanded="open"
    @click="$emit('toggle')"
    @dragover="hover"
    @dragleave="over = false"
    @drop="drop"
  >
    <span class="pile__stack">
      <span v-for="(src, i) in cards" :key="i" class="pile__card" :class="{ 'pile__card--note': !src }" :style="src ? { backgroundImage: `url('/uploads/${src}')` } : undefined">
        <v-icon v-if="!src && i === cards.length - 1" size="26">{{ icon }}</v-icon>
      </span>
    </span>
    <span class="pile__label"><v-icon size="20">{{ icon }}</v-icon>{{ label }}<em>{{ count }}</em><v-icon size="18">{{ open ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon></span>
  </button>
</template>

<script setup lang="ts">
/** A closed pile: a few cards on a heap and how many there are. Click opens it, dropping on it puts something in. */
const props = defineProps<{ label: string, icon: string, color: string, count: number, images?: string[], open: boolean, accepts: 'story' | 'scene' }>()
const emit = defineEmits<{ 'toggle': [], 'drop-on': [] }>()
const tone = useThemeTone()
const drag = useStoryDrag()
const cards = computed(() => (props.images?.length ? props.images.slice(0, 3).reverse() : ['', '', '']))
const over = ref(false)
function hover(e: DragEvent) {
  if (drag.value?.kind !== props.accepts) return
  e.preventDefault()
  over.value = true
}
function drop(e: DragEvent) {
  if (!over.value) return
  e.preventDefault()
  over.value = false
  emit('drop-on')
}
</script>

<style scoped>
.pile {
  display: flex;
  align-items: center;
  gap: 22px;
  padding: 10px 16px 10px 18px;
  cursor: pointer;
  border-radius: 16px;
}
.pile:hover,
.pile--open {
  background: color-mix(in srgb, var(--pile) 12%, transparent);
}
.pile--into {
  background: color-mix(in srgb, var(--pile) 28%, transparent);
  box-shadow: 0 0 0 3px var(--pile);
}
.pile__stack {
  position: relative;
  width: 104px;
  height: 70px;
}
.pile__card {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--pile);
  background: rgb(var(--v-theme-surface)) center 22% / cover;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 11px;
  filter: saturate(0.6) brightness(0.72);
  transition: filter 0.16s, transform 0.16s;
}
.pile__card--note {
  border: 2px dashed color-mix(in srgb, var(--pile) 55%, transparent);
  filter: none;
}
.pile__card:nth-last-child(3) {
  transform: rotate(-8deg) translate(-6px, 3px);
}
.pile__card:nth-last-child(2) {
  transform: rotate(6deg) translate(7px, 1px);
}
.pile:hover .pile__card {
  filter: none;
}
.pile__label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 700;
  color: color-mix(in srgb, var(--pile) 78%, rgb(var(--v-theme-on-surface)));
}
.pile__label em {
  padding: 1px 10px;
  font-size: 14px;
  font-style: normal;
  background: color-mix(in srgb, var(--pile) 22%, transparent);
  border-radius: 12px;
}
</style>
