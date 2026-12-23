<template>
  <span class="fact" :class="{ 'fact--strong': color }" :style="color ? { '--fact': tone(color) } : undefined"><v-icon v-if="icon" size="15" :style="iconColor ? { color: tone(iconColor) } : undefined">{{ icon }}</v-icon><slot /><v-tooltip v-if="label" activator="parent" location="top">{{ label }}</v-tooltip></span>
</template>

<script setup lang="ts">
/** One fact as a pill. A color makes it stand out; without one it stays quiet. */
defineProps<{ icon?: string, color?: string, iconColor?: string, label?: string }>()
const tone = useThemeTone()
</script>

<style scoped>
.fact {
  --fact: rgb(var(--v-theme-on-surface));
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 3px 10px;
  font-size: 13.5px;
  line-height: 1.35;
  border-radius: 14px;
  background: color-mix(in srgb, var(--fact) 9%, transparent);
}
.fact--strong {
  font-weight: 700;
  color: color-mix(in srgb, var(--fact) 72%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--fact) 20%, transparent);
}
.fact :deep(small) {
  opacity: 0.65;
}
</style>
