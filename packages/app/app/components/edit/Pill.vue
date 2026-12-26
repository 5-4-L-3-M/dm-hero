<template>
  <span class="pill" :class="{ 'pill--empty': !value && !typing }" :style="{ '--tone': tone(color) }">
    <v-icon size="17">{{ value || typing ? icon : 'mdi-plus' }}</v-icon>
    <span class="pill__box">
      <span class="pill__size" aria-hidden="true">{{ value || label }}</span>
      <input v-model="value" size="1" :list="options?.length ? id : undefined" :placeholder="label" :aria-label="label" @focus="typing = true" @blur="typing = false" />
    </span>
    <datalist v-if="options?.length" :id="id"><option v-for="o in options" :key="o" :value="o" /></datalist>
    <v-tooltip activator="parent" location="top" :disabled="!value">{{ label }}</v-tooltip>
  </span>
</template>

<script setup lang="ts">
/** A short fact as a pill you type in. Empty, it is a dashed "+ Name". */
defineProps<{ label: string, icon: string, color: string, options?: string[] }>()
const value = defineModel<string | null | undefined>()
const typing = ref(false)
const id = useId()
const tone = useThemeTone()
</script>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-height: 34px;
  padding: 0 13px 0 10px;
  font-size: 14.5px;
  font-weight: 700;
  color: color-mix(in srgb, var(--tone) 75%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--tone) 22%, transparent);
  border: 1px solid transparent;
  border-radius: 99px;
}
.pill:focus-within {
  border-color: var(--tone);
}
.pill--empty.pill--empty {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), 0.72);
  background: none;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.32);
}
.pill__box {
  display: inline-grid;
  min-width: 0;
}
.pill__size,
.pill input {
  grid-area: 1 / 1;
  min-width: 0;
  font: inherit;
  white-space: pre;
}
.pill__size {
  padding-right: 3px;
  overflow: hidden;
  visibility: hidden;
}
.pill input {
  width: 100%;
  color: inherit;
  background: none;
  border: 0;
  outline: none;
}
.pill input::placeholder {
  color: inherit;
  opacity: 1;
}
.pill input::-webkit-calendar-picker-indicator {
  display: none !important;
}
</style>
