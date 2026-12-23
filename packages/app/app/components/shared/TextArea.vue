<template>
  <!-- A normal text box that shows the same small toolbar everywhere while you write in it -->
  <div class="text-area" :class="$attrs.class" @focusin="writing = true" @focusout="left">
    <div v-if="writing" class="text-area__tools" @mousedown.prevent>
      <v-btn icon="mdi-format-bold" size="x-small" variant="text" :title="$t('textTools.bold')" @click="bold" />
      <v-btn icon="mdi-format-list-bulleted" size="x-small" variant="text" :title="$t('textTools.bullet')" @click="prefix('- ')" />
      <v-btn icon="mdi-format-header-pound" size="x-small" variant="text" :title="$t('textTools.heading')" @click="prefix('## ')" />
      <span class="text-area__sep" />
      <button v-for="tone in SCENE_TONES" :key="tone.key" type="button" class="bare text-area__tone" :style="{ '--tone': tone.color }" :aria-label="$t(`textTools.blocks.${tone.key}`)" @click="block($t(`textTools.blocks.${tone.key}`))">
        <v-icon size="16">{{ tone.icon }}</v-icon>
        <v-tooltip activator="parent" location="top">{{ $t(`textTools.blocks.${tone.key}`) }}</v-tooltip>
      </button>
      <span class="text-area__sep" />
      <v-btn size="x-small" variant="text" prepend-icon="mdi-dice-d20-outline" @click="insert($t('textTools.ladderText'))">{{ $t('ladder.title') }}</v-btn>
    </div>
    <v-textarea ref="field" v-bind="{ ...$attrs, class: undefined }" :model-value="modelValue" @update:model-value="emit('update:modelValue', $event ?? '')">
      <template v-for="(_, name) in $slots" #[name]="slot">
        <slot :name="name" v-bind="slot ?? {}" />
      </template>
    </v-textarea>
  </div>
</template>

<script setup lang="ts">
import { SCENE_TONES } from '~/utils/sceneBlocks'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ modelValue: string | null | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const field = shallowRef<{ $el: HTMLElement } | null>(null)
const writing = ref(false)

function left(e: FocusEvent) {
  if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) writing.value = false
}
const box = () => field.value?.$el.querySelector<HTMLTextAreaElement>('textarea:not([readonly])') ?? null

/** Replace part of the text and leave the cursor (or a selection) where typing goes on */
async function put(from: number, to: number, text: string, selectFrom: number, selectTo = selectFrom) {
  const now = props.modelValue ?? ''
  emit('update:modelValue', now.slice(0, from) + text + now.slice(to))
  await nextTick()
  const el = box()
  el?.focus()
  el?.setSelectionRange(selectFrom, selectTo)
}
function bold() {
  const el = box()
  if (!el) return
  const { selectionStart: a, selectionEnd: b } = el
  put(a, b, `**${(props.modelValue ?? '').slice(a, b)}**`, a + 2, b + 2)
}
/** Put a mark in front of every selected line, or take it off when they all have it */
function prefix(mark: string) {
  const el = box()
  if (!el) return
  const now = props.modelValue ?? ''
  const a = now.lastIndexOf('\n', el.selectionStart - 1) + 1
  const end = now.indexOf('\n', el.selectionEnd)
  const b = end < 0 ? now.length : end
  const lines = now.slice(a, b).split('\n')
  const on = lines.every(l => l.startsWith(mark))
  const text = lines.map(l => (on ? l.slice(mark.length) : mark + l)).join('\n')
  put(a, b, text, a + text.length)
}
/** On its own lines, with a blank line before it */
function insert(text: string) {
  const at = box()?.selectionEnd ?? (props.modelValue ?? '').length
  const before = (props.modelValue ?? '').slice(0, at)
  const lead = !before.trim() ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
  put(at, at, lead + text, at + lead.length + text.length)
}
const block = (name: string) => insert(`${name.toUpperCase()}\n- `)
</script>

<style scoped>
.text-area__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  margin-bottom: 4px;
}
.text-area__sep {
  width: 1px;
  height: 18px;
  margin: 0 4px;
  background: rgba(var(--v-theme-on-surface), 0.2);
}
.text-area__tone {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  color: color-mix(in srgb, var(--tone) 80%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--tone) 14%, transparent);
  cursor: pointer;
}
.text-area__tone:hover {
  background: color-mix(in srgb, var(--tone) 32%, transparent);
}
</style>
