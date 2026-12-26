<template>
  <div class="fold" :class="{ 'fold--open': open }">
    <button type="button" class="bare fold__head" :aria-expanded="open" @click="open = !open">
      <v-icon size="21" :style="{ color: tone(color) }">{{ icon }}</v-icon>
      <strong>{{ title }}</strong>
      <span class="fold__peek">{{ open ? '' : peek }}</span>
      <v-icon size="20" class="fold__arrow">mdi-chevron-down</v-icon>
    </button>
    <div v-if="open" class="fold__body"><slot /></div>
  </div>
</template>

<script setup lang="ts">
/** Something rarely changed: one line that says what is in it, open it to edit */
defineProps<{ title: string, icon: string, color: string, peek?: string }>()
const open = ref(false)
const tone = useThemeTone()
</script>

<style scoped>
.fold {
  min-width: 0;
  background: rgba(var(--v-theme-on-surface), 0.045);
  border-radius: 12px;
}
.fold--open {
  grid-column: 1 / -1;
}
.fold__head {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 46px;
  padding: 0 12px;
  font-size: 15px;
  text-align: left;
  cursor: pointer;
  border-radius: 12px;
}
.fold__head:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.fold__head:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.fold__head strong {
  white-space: nowrap;
}
.fold__peek {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.65;
}
.fold__arrow {
  transition: transform 0.15s;
}
.fold--open .fold__arrow {
  transform: rotate(180deg);
}
.fold__body {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
  align-items: start;
  padding: 4px 12px 12px;
}
.fold__body > :deep(.edit-wide) {
  grid-column: 1 / -1;
}
</style>
