<template>
  <button type="button" class="bare count" :aria-label="`${label}: ${n}`">
    <v-icon size="15" :style="{ color: tone(color) }">{{ icon }}</v-icon>{{ n }}
    <v-tooltip activator="parent" location="top">{{ label }}</v-tooltip>
  </button>
</template>

<script setup lang="ts">
/** How many of one kind are linked: a colored icon and the number */
defineProps<{ n: number, label: string, icon: string, color: string }>()
const tone = useThemeTone()
</script>

<style scoped>
.count {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  font-size: 13px;
  border-radius: 8px;
}
.count:hover {
  text-decoration: underline;
}
</style>
