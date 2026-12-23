<template>
  <!-- Four bottles, each bigger and fancier than the last. They fill up when you point at them -->
  <div class="shelf" :style="{ '--potion': tone('#e0445a') }">
    <button
      v-for="p in BOTTLES"
      :key="p.key"
      type="button"
      class="bare bottle"
      :class="{ 'bottle--on': picked === p.key }"
      :aria-label="`${$t(`party.potions.${p.key}`)}, ${p.dice}`"
      :aria-pressed="picked === p.key"
      @click="emit('pick', p.key)"
    >
      <span class="bottle__pill">{{ $t(`party.potions.${p.key}`) }} <small>{{ p.dice }}</small></span>
      <svg :viewBox="`0 0 ${p.w} ${p.h}`" :width="p.w * 1.15" :height="p.h * 1.15" aria-hidden="true">
        <clipPath :id="`${uid}-${p.key}`"><path :d="p.body" /></clipPath>
        <g :clip-path="`url(#${uid}-${p.key})`">
          <g class="bottle__liquid">
            <path :d="`M-4 ${p.top} q${p.w / 8} -4 ${p.w / 4} 0 t${p.w / 4} 0 t${p.w / 4} 0 t${p.w / 4} 0 t${p.w / 4} 0 V${p.h + 4} H-4 Z`" />
            <circle v-for="(b, i) in p.bubbles" :key="i" :cx="b[0]" :cy="b[1]" :r="b[2]" class="bottle__bubble" />
          </g>
        </g>
        <path :d="p.body" class="bottle__line" />
        <path :d="p.extra" class="bottle__line bottle__line--extra" />
      </svg>
      <span v-if="counts[p.key]" class="bottle__count">×{{ counts[p.key] }}<v-tooltip activator="parent" location="bottom">{{ $t('party.potions.inBag', { count: counts[p.key] }) }}</v-tooltip></span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { HEALING_POTIONS, type PotionKey } from '~~/types/potions'

/** Which healing potion? `counts` = how many of each they carry */
defineProps<{ picked: PotionKey | null, counts: Record<PotionKey, number> }>()
const emit = defineEmits<{ pick: [key: PotionKey] }>()
const tone = useThemeTone()
const uid = useId()

/** body = the glass (gets filled up to `top`), extra = cork, bands, gems */
const DRAWN: Record<PotionKey, { w: number, h: number, top: number, body: string, extra: string, bubbles: number[][] }> = {
  healing: {
    w: 30, h: 40, top: 23, bubbles: [[12, 31, 1.5], [18, 28, 1]],
    body: 'M12 9 V16 C6 18 3 22 3 27 C3 34 8 38 15 38 C22 38 27 34 27 27 C27 22 24 18 18 16 V9 Z',
    extra: 'M12 9 V4 H18 V9',
  },
  greater: {
    w: 40, h: 54, top: 30, bubbles: [[15, 43, 2], [24, 39, 1.5], [20, 47, 1]],
    body: 'M15 13 V21 C7 24 3 30 3 37 C3 46 10 52 20 52 C30 52 37 46 37 37 C37 30 33 24 25 21 V13 Z',
    extra: 'M13 13 H27 M15 13 V8 C15 5 25 5 25 8 V13 M14 21 H26 M9 38 C9 34 11 31 14 29',
  },
  superior: {
    w: 50, h: 68, top: 36, bubbles: [[19, 52, 2.4], [30, 47, 1.8], [25, 58, 1.3]],
    body: 'M20 17 V26 L7 38 L4 48 L13 63 L25 66 L37 63 L46 48 L43 38 L30 26 V17 Z',
    extra: 'M17 17 H33 M19 17 L21 10 H29 L31 17 M25 3 L29 7 L25 11 L21 7 Z M19 26 H31 M7 38 L18 42 L25 38 L32 42 L43 38 M18 42 L13 63 M32 42 L37 63',
  },
  supreme: {
    w: 66, h: 84, top: 42, bubbles: [[26, 64, 2.8], [39, 57, 2], [33, 72, 1.6], [44, 67, 1.3]],
    body: 'M27 24 V33 C19 35 10 42 10 53 C10 67 20 76 33 80 C46 76 56 67 56 53 C56 42 47 35 39 33 V24 Z',
    extra: 'M23 24 H43 M25 24 L21 11 L28 16 L33 6 L38 16 L45 11 L41 24 M33 3 V3.1 M25 33 H41 M10 50 C2 48 2 36 9 35 C12 35 13 38 11 40 M56 50 C64 48 64 36 57 35 C54 35 53 38 55 40 M33 49 L40 57 L33 65 L26 57 Z M26 57 H40 M58 14 V22 M54 18 H62 M7 16 V22 M4 19 H10',
  },
}
const BOTTLES = HEALING_POTIONS.map(p => ({ ...p, ...DRAWN[p.key] }))
</script>

<style scoped>
.shelf {
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  gap: 6px;
  padding: 30px 6px 0;
  border-bottom: 3px solid rgba(var(--v-theme-on-surface), 0.16);
}
.bottle {
  position: relative;
  display: flex;
  flex: 1;
  align-items: flex-end;
  justify-content: center;
  height: 102px;
  cursor: pointer;
  color: rgba(var(--v-theme-on-surface), 0.6);
  transition: color 0.2s;
}
.bottle svg {
  overflow: visible;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform-origin: bottom;
}
.bottle:hover svg,
.bottle--on svg {
  transform: scale(1.06);
}
.bottle:hover,
.bottle:focus-visible,
.bottle--on {
  color: rgb(var(--v-theme-on-surface));
}
.bottle__line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.bottle__line--extra {
  stroke-width: 1.5;
}
.bottle__liquid {
  fill: color-mix(in oklch, var(--potion) 60%, #c4122f); /* themed, but still clearly a red potion */
  transform: translateY(100%);
  transition: transform 0.45s ease-out;
}
.bottle:hover .bottle__liquid,
.bottle:focus-visible .bottle__liquid,
.bottle--on .bottle__liquid {
  transform: none;
}
.bottle__bubble {
  fill: rgba(255, 255, 255, 0.55);
}
.bottle__pill {
  position: absolute;
  bottom: calc(100% + 1px);
  left: 50%;
  z-index: 1;
  padding: 2px 10px;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  pointer-events: none;
  border-radius: 12px;
  color: rgb(var(--v-theme-on-surface));
  background: color-mix(in srgb, var(--potion) 45%, rgb(var(--v-theme-surface)));
  opacity: 0;
  transform: translate(-50%, 5px);
  transition: opacity 0.15s, transform 0.2s;
}
.bottle:first-child .bottle__pill {
  left: 0;
  transform: translate(0, 5px);
}
.bottle:last-child .bottle__pill {
  right: 0;
  left: auto;
  transform: translate(0, 5px);
}
.bottle:hover .bottle__pill,
.bottle:focus-visible .bottle__pill,
.shelf:not(:hover) .bottle--on .bottle__pill {
  opacity: 1;
  transform: translate(-50%, 0);
}
.bottle:first-child:hover .bottle__pill,
.bottle:last-child:hover .bottle__pill,
.bottle:first-child:focus-visible .bottle__pill,
.bottle:last-child:focus-visible .bottle__pill,
.shelf:not(:hover) .bottle--on:first-child .bottle__pill,
.shelf:not(:hover) .bottle--on:last-child .bottle__pill {
  transform: none;
}
.bottle__pill small {
  font-weight: 500;
  opacity: 0.8;
}
.bottle__count {
  position: absolute;
  right: 4px;
  bottom: 3px;
  padding: 0 6px;
  font-size: 12px;
  font-weight: 800;
  border-radius: 9px;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
@media (prefers-reduced-motion: reduce) {
  .bottle *,
  .bottle {
    transition: none;
  }
}
</style>
