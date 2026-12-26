<template>
  <label class="num" :style="{ '--tone': tone(color) }">
    <input v-model="value" :type="number ? 'number' : 'text'" :placeholder="placeholder ?? '–'" :aria-label="label" @focus="($event.target as HTMLInputElement).select()" />
    <span>{{ label }}</span>
    <v-tooltip v-if="hint" activator="parent" location="top">{{ hint }}</v-tooltip>
  </label>
</template>

<script setup lang="ts">
/** A number as a colored tile: big on top, what it is below. Type right in it. */
defineProps<{ label: string, color: string, number?: boolean, placeholder?: string, hint?: string }>()
const value = defineModel<string | number | null>()
const tone = useThemeTone()
</script>

<style scoped>
.num {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  padding: 9px 4px 8px;
  cursor: text;
  background: color-mix(in srgb, var(--tone) 20%, transparent);
  border-radius: 12px;
}
.num:hover {
  background: color-mix(in srgb, var(--tone) 27%, transparent);
}
.num:focus-within {
  box-shadow: inset 0 0 0 2px var(--tone);
}
.num input {
  width: 100%;
  font-size: 21px;
  font-weight: 700;
  color: inherit;
  text-align: center;
  background: none;
  border: 0;
  outline: none;
  appearance: textfield;
}
.num input::-webkit-inner-spin-button {
  display: none;
}
.num input::placeholder {
  color: inherit;
  opacity: 0.35;
}
.num span {
  font-size: 12.5px;
  color: color-mix(in srgb, var(--tone) 70%, rgb(var(--v-theme-on-surface)));
}
</style>
