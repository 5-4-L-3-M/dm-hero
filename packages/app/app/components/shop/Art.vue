<template>
  <span class="art" :class="{ 'art--bare': bare }" :style="{ '--tint': tone(iconTint(icon)), '--size': `${size}px` }">
    <img v-if="image && image !== broken" :src="`/uploads/${image}`" alt="" loading="lazy" @error="broken = image" />
    <SharedGameIcon v-else :name="icon" :size="size" />
  </span>
</template>

<script setup lang="ts">
import { iconTint } from '~~/types/shopIcons'

/** A thing's own picture, or its drawing glowing softly in a color of its own */
withDefaults(defineProps<{ icon: string, image?: string | null, size?: number, /** Just the drawing, no glow behind it */ bare?: boolean }>(), { image: null, size: 58 })
const tone = useThemeTone()
/** A picture whose file is gone: the drawing instead */
const broken = ref<string | null>(null)
</script>

<style scoped>
.art {
  position: relative;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 10px;
  color: var(--tint);
  background: radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--tint) 32%, rgb(var(--v-theme-background))), rgb(var(--v-theme-background)) 74%);
}
.art--bare {
  width: var(--size);
  height: var(--size);
  flex: none;
  background: none;
}
.art img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
