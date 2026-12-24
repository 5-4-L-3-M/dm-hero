<template>
  <a class="face" :class="{ 'face--far': far }" role="button" tabindex="0" :aria-label="name" :style="{ '--size': `${size}px`, '--ring': tone(ring ?? ENTITY_COLORS[toPreviewType(type) ?? 'npc']) }" @pointerenter="kind && hover.over(kind, id, $event.currentTarget as HTMLElement)" @pointerleave="hover.out()" @click.stop="go" @keydown.enter.stop.prevent="go">
    <span class="face__pic" :class="{ 'face__pic--ring': !!ring }">
      <img v-if="image" :src="`/uploads/${image}`" alt="" loading="lazy" />
      <template v-else>{{ name[0] }}</template>
    </span>
    <span v-if="!bare" class="face__name">{{ firstName(name) }}</span>
    <small v-if="note" class="face__note">{{ note }}</small>
  </a>
</template>

<script setup lang="ts">
import { toPreviewType } from '~/stores/entityTabs'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { firstName } from '~~/types/names'

/** Someone as their portrait with a first name: rest on it for the card, click for the side tab */
const props = withDefaults(defineProps<{ id: number, name: string, image?: string | null, type?: string, size?: number, /** Color of the ring around them */ ring?: string, /** Smaller in weight: they belong here in some way, but aren't here */ far?: boolean, /** No name under it */ bare?: boolean, note?: string | null }>(), { image: null, type: 'NPC', size: 56, ring: undefined, note: null })
const hover = useHoverCardStore()
const tone = useThemeTone()
const open = useOpenEntry()
const kind = computed(() => toPreviewType(props.type))
function go(e: Event) {
  hover.out()
  if (kind.value) open(kind.value, props.id, props.name, e.currentTarget as HTMLElement, e instanceof MouseEvent && (e.ctrlKey || e.metaKey))
}
</script>

<style scoped>
.face {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: max-content;
  min-width: max(var(--size), 60px);
  max-width: max(var(--size), 82px);
  color: inherit;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}
.face__pic {
  display: grid;
  place-items: center;
  width: var(--size);
  height: var(--size);
  overflow: hidden;
  font-size: calc(var(--size) * 0.4);
  font-weight: 700;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ring) 22%, rgb(var(--v-theme-surface)));
  transition: box-shadow 0.15s;
}
.face__pic--ring {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 4px var(--ring);
}
.face:hover .face__pic,
.face:focus-visible .face__pic {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 5px var(--ring);
}
.face:focus-visible {
  outline: none;
}
.face__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.face__name {
  margin-top: 5px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.15;
  overflow-wrap: anywhere;
}
.face__note {
  font-size: 12px;
  line-height: 1.2;
  opacity: 0.72;
}
.face--far {
  opacity: 0.6;
}
.face--far:hover {
  opacity: 1;
}
</style>
