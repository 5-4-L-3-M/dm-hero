<template>
  <a class="ptile" :class="{ 'ptile--row': row }" role="button" tabindex="0" :style="{ '--type': tone(getLocationTypeColor(type)) }" @pointerenter="hover.over('location', id, $event.currentTarget as HTMLElement)" @pointerleave="hover.out()" @click="go" @keydown.enter.prevent="go">
    <img v-if="image" :src="`/uploads/${image}`" alt="" loading="lazy" class="ptile__pic" />
    <span v-else class="ptile__pic ptile__pic--none"><v-icon size="34">{{ getLocationTypeIcon(type) }}</v-icon></span>
    <span class="ptile__name"><v-icon v-if="image" size="16">{{ getLocationTypeIcon(type) }}</v-icon>{{ name }}</span>
  </a>
</template>

<script setup lang="ts">
/** A place as its picture and name: rest on it for the card, click for the side tab */
const props = defineProps<{ id: number, name: string, image?: string | null, type?: string | null, /** One slim line instead of a picture */ row?: boolean }>()
defineOptions({ inheritAttrs: false })
const hover = useHoverCardStore()
const open = useOpenEntry()
const tone = useThemeTone()
const { getLocationTypeIcon, getLocationTypeColor } = useEntityIcons()
function go(e: Event) {
  hover.out()
  open('location', props.id, props.name, e.currentTarget as HTMLElement, e instanceof MouseEvent && (e.ctrlKey || e.metaKey))
}
</script>

<style scoped>
.ptile {
  align-self: start;
  overflow: hidden;
  color: inherit;
  text-decoration: none;
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
  transition: box-shadow 0.15s;
}
.ptile:hover,
.ptile:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--type);
}
.ptile__pic {
  display: block;
  width: 100%;
  height: 92px;
  object-fit: cover;
}
.ptile__pic--none {
  display: grid;
  place-items: center;
  color: var(--type);
  background: color-mix(in srgb, var(--type) 16%, transparent);
}
.ptile__name {
  display: flex;
  gap: 6px;
  padding: 7px 10px 9px;
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.25;
}
.ptile__name .v-icon {
  color: var(--type);
}
.ptile--row {
  display: flex;
  align-items: center;
  gap: 4px;
}
.ptile--row .ptile__pic {
  flex: none;
  width: 44px;
  height: 44px;
}
.ptile--row .ptile__pic--none :deep(.v-icon) {
  font-size: 22px;
}
</style>
