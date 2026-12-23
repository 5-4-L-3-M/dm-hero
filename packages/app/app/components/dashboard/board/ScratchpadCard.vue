<template>
  <textarea
    :value="local"
    class="pad"
    :placeholder="$t('dashboardBoards.cards.scratchpad.placeholder')"
    @input="onInput(($event.target as HTMLTextAreaElement).value)"
  />
</template>

<script setup lang="ts">
/** Free notes that stay with this dashboard (saved a moment after you stop typing). */
const props = defineProps<{ text: string }>()
const emit = defineEmits<{ change: [text: string] }>()
let timer: ReturnType<typeof setTimeout> | null = null
const local = ref(props.text)
watch(() => props.text, (v) => {
  if (!timer) local.value = v
})
function onInput(v: string) {
  local.value = v
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    emit('change', local.value)
  }, 600)
}
</script>

<style scoped>
.pad {
  display: block; /* inline, it leaves a gap below and the card scrolls for nothing */
  width: 100%;
  height: 100%;
  resize: none;
  outline: none;
  border: none;
  font-family: inherit;
  font-size: 0.875rem;
  line-height: 24px;
  color: rgb(var(--v-theme-on-surface));
  /* Ruled lines that move with the text */
  background: repeating-linear-gradient(transparent 0 23px, color-mix(in srgb, #b98a2c 28%, transparent) 23px 24px) local;
}
</style>
