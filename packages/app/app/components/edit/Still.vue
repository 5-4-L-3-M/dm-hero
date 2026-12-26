<template>
  <button type="button" class="bare still" :aria-label="$t('common.images')">
    <img v-if="image" :src="`/uploads/${image}`" alt="" />
    <v-icon v-else size="56" class="still__none">{{ icon }}</v-icon>
    <span class="still__tool"><v-icon size="19">mdi-camera</v-icon></span>
    <v-tooltip activator="parent" location="bottom">{{ $t('edit.changePicture') }}</v-tooltip>
  </button>
</template>

<script setup lang="ts">
/** The main picture; click to change it under Pictures */
defineProps<{ image?: string | null, icon: string }>()
</script>

<style scoped>
.still {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  overflow: hidden;
  aspect-ratio: 1.15;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border-radius: 14px;
}
.still img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.still__none {
  opacity: 0.35;
}
.still__tool {
  position: absolute;
  bottom: 10px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  color: #fff;
  background: rgba(18, 19, 28, 0.78);
  border-radius: 50%;
}
.still:hover .still__tool {
  background: rgba(18, 19, 28, 0.95);
}
.still:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
</style>
