<template>
  <article
    class="lcard"
    :class="{ 'lcard--lit': lit, 'lcard--faded': faded }"
    :style="{ '--kind': tone(color) }"
    role="button"
    tabindex="0"
    @click="emit('open')"
    @keydown.enter.self="emit('open')"
  >
    <div class="lcard__top">
      <button v-if="image" type="button" class="bare lcard__pic" :aria-label="name" @click.stop="emit('image')"><img :src="`/uploads/${image}`" alt="" loading="lazy" /></button>
      <span v-else class="lcard__pic" :style="iconColor ? { '--kind': tone(iconColor) } : undefined"><v-icon size="30">{{ icon }}</v-icon></span>
      <div class="lcard__main">
        <div class="lcard__name"><slot name="mark" />{{ name }}</div>
        <div v-if="facts" class="lcard__facts">{{ facts }}</div>
        <div v-if="$slots.pills" class="lcard__pills"><slot name="pills" /></div>
      </div>
    </div>
    <slot />
    <p v-if="$slots.text" class="lcard__text"><slot name="text" /></p>
    <div v-if="$slots.foot" class="lcard__foot" :class="{ 'lcard__foot--bare': bareFoot }"><slot name="foot" /></div>
    <!-- Pinned shows without hovering, on the picture's corner -->
    <v-icon v-if="pinned" class="lcard__pin" size="14">mdi-pin</v-icon>
    <div class="lcard__tools" @click.stop @keydown.stop><slot name="tools" /></div>
  </article>
</template>

<script setup lang="ts">
/** The shape every list card shares: picture or icon, name, facts, pills, a bit of text, links; tools show on hover */
defineProps<{
  name: string
  color: string
  icon: string
  /** For the icon tile when it says more than the card's own color */
  iconColor?: string
  image?: string | null
  facts?: string
  pinned?: boolean
  lit?: boolean
  faded?: boolean
  /** Nothing in the foot but its button: tuck it into the corner */
  bareFoot?: boolean
}>()
const emit = defineEmits<{ open: [], image: [] }>()
const tone = useThemeTone()
</script>

<style scoped>
.lcard {
  position: relative;
  min-width: 0;
  padding: calc(var(--room) - 2px);
  cursor: pointer;
  background: rgb(var(--v-theme-surface));
  border: 1px solid color-mix(in srgb, var(--kind) 22%, transparent);
  border-radius: 12px;
  transition: border-color 0.15s, background-color 0.15s;
}
.lcard:hover,
.lcard:focus-visible {
  background: color-mix(in srgb, var(--kind) 6%, rgb(var(--v-theme-surface)));
  border-color: color-mix(in srgb, var(--kind) 60%, transparent);
  outline: none;
}
.lcard--faded {
  opacity: 0.6;
}
.lcard--lit {
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--kind) 60%, transparent);
}
.lcard__top {
  display: flex;
  gap: 12px;
}
.lcard__pic {
  display: flex;
  flex: 0 0 72px;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  overflow: hidden;
  color: var(--kind);
  background: color-mix(in srgb, var(--kind) 16%, transparent);
  border-radius: 10px;
}
.lcard__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.lcard__main {
  flex: 1;
  min-width: 0;
}
.lcard__name {
  display: flex;
  gap: 6px;
  align-items: baseline;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.lcard__facts {
  overflow: hidden;
  font-size: 13px;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.75;
}
.lcard__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 5px;
}
.lcard__pills :deep(.fact) {
  padding: 2px 9px;
  font-size: 12.5px;
}
.lcard__text {
  display: -webkit-box;
  margin: 8px 0 0;
  overflow: hidden;
  font-size: 13.5px;
  line-height: 1.45;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
}
.lcard__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: center;
  min-height: 24px;
  margin-top: 6px;
}
/* Nothing linked yet: only the tag button, tucked into the corner */
.lcard__foot--bare {
  position: absolute;
  right: 6px;
  bottom: 4px;
  margin: 0;
}
.lcard__tools {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  /* Covers the end of a long name only while the pointer is here */
  background: color-mix(in srgb, var(--kind) 6%, rgb(var(--v-theme-surface)));
  border-radius: 8px;
}
.lcard__tools,
.lcard__foot :deep(.tag-pinner__add) {
  opacity: 0;
  transition: opacity 0.15s;
}
.lcard:hover .lcard__tools,
.lcard:focus-within .lcard__tools,
.lcard__tools:has([aria-expanded='true']),
.lcard:hover :deep(.tag-pinner__add),
.lcard:focus-within :deep(.tag-pinner__add) {
  opacity: 1;
}
.lcard__pin {
  position: absolute;
  top: 4px;
  left: 4px;
  padding: 2px;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  border-radius: 6px;
}
/* A touch screen has nothing to hover with: the tools are simply there */
@media (hover: none) and (pointer: coarse) {
  .lcard__tools,
  .lcard__foot :deep(.tag-pinner__add) {
    opacity: 1;
  }
}
</style>
