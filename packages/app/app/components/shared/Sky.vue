<template>
  <!-- eslint-disable vue/no-v-html -- our own drawings, never typed text -->
  <svg class="sky" :class="{ 'sky--lit': lit }" viewBox="0 0 64 46" :width="width" :height="width * 46 / 64" :style="{ '--sky': tone(color) }" aria-hidden="true">
    <clipPath :id="uid"><rect width="64" height="46" rx="8" /></clipPath>
    <g :clip-path="`url(#${uid})`">
      <g class="sky__paint"><rect width="64" height="46" class="sky__air" /><g v-html="art.paint" /></g>
      <g class="sky__lines" v-html="art.lines" />
    </g>
    <rect x="0.8" y="0.8" width="62.4" height="44.4" rx="7.4" class="sky__frame" />
  </svg>
</template>

<script setup lang="ts">
import { skyArt } from '~~/types/skies'

/** A little sky: a quiet outline, painted when `lit` (or when the button around it says so with --lit: 1) */
const props = withDefaults(defineProps<{ sky?: string, color: string, width?: number, lit?: boolean }>(), { sky: 'cloudy', width: 64 })
const uid = useId()
const tone = useThemeTone()
const art = computed(() => skyArt(props.sky))
</script>

<style scoped>
.sky {
  display: block;
  flex: none;
}
.sky__air {
  fill: var(--sky);
}
.sky__paint {
  opacity: var(--lit, 0);
  transition: opacity 0.3s;
}
.sky--lit .sky__paint {
  opacity: 1;
}
.sky__lines,
.sky__frame {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.sky__frame {
  stroke-width: 1.2;
  opacity: 0.45;
}
@media (prefers-reduced-motion: reduce) {
  .sky__paint {
    transition: none;
  }
}
</style>
