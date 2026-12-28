<template>
  <!-- A piece of text to read; click it to write. Empty, it says in one line what belongs there. -->
  <section class="note" :class="{ 'note--empty': !text && !writing }">
    <h4 v-if="text || writing"><v-icon size="17">{{ icon }}</v-icon>{{ title }}</h4>
    <div v-if="writing" @keydown.esc.stop="writing = false" @keydown.ctrl.enter="done" @keydown.meta.enter="done">
      <SharedTextArea v-model="draft" :placeholder="hint" variant="outlined" density="compact" rows="3" auto-grow hide-details autofocus maxlength="20000" />
      <div class="d-flex justify-end ga-1 mt-1">
        <v-btn size="small" variant="text" @click="writing = false">{{ $t('common.cancel') }}</v-btn>
        <v-btn size="small" color="primary" variant="flat" @click="done">{{ $t('common.save') }}</v-btn>
      </div>
    </div>
    <div v-else-if="text" class="note__text" role="button" tabindex="0" :aria-label="$t('things.write', { what: title })" @click="write" @keydown.enter.self="write"><SharedFormattedText :text="text" /></div>
    <button v-else type="button" class="bare note__none" @click="write"><v-icon size="17">{{ icon }}</v-icon><span><b>{{ title }}</b> {{ hint }}</span></button>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ text?: string | null, title: string, /** What to write here, as a short question */ hint: string, icon: string }>()
const emit = defineEmits<{ save: [text: string] }>()
const writing = ref(false)
const draft = ref('')
function write(e: Event) {
  // A name in the text opens that entry instead
  if ((e.target as Element).closest?.('a, .formatted-text button')) return
  if (window.getSelection()?.toString()) return
  draft.value = props.text ?? ''
  writing.value = true
}
function done() {
  if (!writing.value) return
  writing.value = false
  if (draft.value.trim() !== (props.text ?? '')) emit('save', draft.value.trim())
}
// Closing the page mid-sentence keeps what was written
onBeforeUnmount(done)
</script>

<style scoped>
.note {
  min-width: 0;
}
.note h4 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 3px;
  font-size: 14px;
  font-weight: 700;
}
.note h4 .v-icon,
.note__none .v-icon {
  color: rgb(var(--v-theme-primary));
}
.note__text {
  padding: 2px 8px;
  margin-left: -8px;
  font-size: 15px;
  cursor: text;
  border-radius: 8px;
}
.note__text:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.note__none {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 8px 12px;
  font-size: 14px;
  line-height: 1.35;
  text-align: left;
  cursor: text;
  border: 1.5px dashed rgba(var(--v-theme-on-surface), 0.22);
  border-radius: 11px;
}
.note__none:hover {
  border-color: rgb(var(--v-theme-primary));
}
</style>
