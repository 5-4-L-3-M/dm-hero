<template>
  <section class="part">
    <h3 class="part__head">
      <v-icon v-if="icon" size="21" :style="{ color: color ? tone(color) : undefined }">{{ icon }}</v-icon>
      <span>{{ title }}</span>
      <v-spacer v-if="$slots.side" />
      <slot name="side" />
    </h3>
    <div class="part__body"><slot /></div>
  </section>
</template>

<script setup lang="ts">
/** A part of an edit screen: a picture, a heading, and its fields in a grid that fits any width */
defineProps<{ title: string, icon?: string, color?: string }>()
const tone = useThemeTone()
</script>

<style scoped>
.part {
  margin-top: 20px;
}
.part:first-child {
  margin-top: 4px;
}
.part__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 15.5px;
  font-weight: 700;
}
.part__body {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  align-items: start;
}
.part__body > :deep(.edit-wide) {
  grid-column: 1 / -1;
}
</style>
