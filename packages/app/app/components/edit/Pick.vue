<template>
  <div class="pick" role="radiogroup" :aria-label="label" :class="{ 'pick--pills': pills }">
    <button v-for="o in options" :key="String(o.value)" type="button" role="radio" class="bare pick__one" :class="{ 'pick__one--on': o.value === value }" :aria-checked="o.value === value" :aria-label="o.label" :style="{ '--tone': o.raw ?? tone(o.color ?? '#c9a27a') }" @click="choose(o.value)">
      <slot name="icon" :option="o"><v-icon v-if="o.icon" size="20">{{ o.icon }}</v-icon><i v-else class="pick__dot" /></slot>
      <span v-if="!o.bare">{{ o.label }}</span>
      <v-tooltip v-if="o.bare || o.hint" activator="parent" location="top">{{ o.hint ?? o.label }}</v-tooltip>
    </button>
    <slot />
  </div>
</template>

<script setup lang="ts" generic="T extends string | number | boolean | null | undefined">
/** One of a few: buttons with a picture, a word and their own color. `pills` for many small ones. */
export interface PickOption<V> { value: V, label: string, icon?: string, /** Shown in the theme's tone */ color?: string, /** Shown as it is */ raw?: string, bare?: boolean, hint?: string }
const props = defineProps<{ options: PickOption<T>[], label?: string, pills?: boolean, /** Click the chosen one again to take it off */ clearable?: boolean }>()
const value = defineModel<T>()
const tone = useThemeTone()
function choose(v: T) {
  value.value = props.clearable && v === value.value ? (null as T) : v
}
</script>

<style scoped>
.pick {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(104px, 1fr));
  gap: 8px;
}
.pick--pills {
  display: flex;
  flex-wrap: wrap;
}
.pick__one {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 4px 10px;
  font-size: 14.5px;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border: 2px solid transparent;
  border-radius: 12px;
}
.pick__one > .v-icon {
  color: var(--tone);
}
.pick__one :deep(.clock__seg) {
  fill: rgba(var(--v-theme-on-surface), 0.3);
}
.pick__one:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.pick__one:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.pick__one--on.pick__one--on {
  font-weight: 700;
  background: color-mix(in srgb, var(--tone) 24%, transparent);
  border-color: var(--tone);
}
.pick--pills > .pick__one {
  min-height: 34px;
  padding: 0 13px 0 10px;
  border-radius: 99px;
}
.pick__dot {
  flex: none;
  width: 13px;
  height: 13px;
  background: var(--tone);
  border-radius: 50%;
}
</style>
