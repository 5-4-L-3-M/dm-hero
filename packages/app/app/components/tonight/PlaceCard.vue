<template>
  <article ref="root" class="place" :class="{ 'place--next': next, 'place--open': open, 'place--into': into, 'place--off': off }" @dragover="over" @dragleave="into = false" @drop.prevent="drop">
    <a class="place__pic" role="button" tabindex="0" :aria-label="title" :style="image ? { backgroundImage: `url(/uploads/${image})` } : {}" @click="emit('open')" @keydown.enter="emit('open')">
      <v-icon v-if="!image" size="44" class="place__blank">{{ icon }}</v-icon>
      <span class="place__kind"><v-icon size="18">{{ icon }}</v-icon></span>
      <strong>{{ title }}</strong>
      <v-tooltip activator="parent" location="top" max-width="340">
        <div v-for="b in place.scenes" :key="b.id">{{ b.title }}</div>
      </v-tooltip>
    </a>
    <span class="place__pcs">
      <v-icon v-if="warned" size="20" color="#c9a8f5" class="place__warn">mdi-eye-off<v-tooltip activator="parent" location="top">{{ $t('bigWorld.reveal.title') }}</v-tooltip></v-icon>
      <button v-for="c in place.champions" :key="c.who.id" type="button" class="bare" :aria-label="c.who.name" @click="openEntry('Player', c.who.id, c.who.name)">
        <StoryFace :entity="{ ...c.who, name: `${firstName(c.who.name)}: ${c.scenes.map(b => b.title).join(', ')}`, image_url: story.entityById(c.who.id)?.image_url }" :size="32" />
      </button>
    </span>
    <div v-if="place.there.length || place.connected.length" class="place__who" :style="{ '--slot': `${slot}px` }">
      <TonightPerson v-for="p in shownThere" :key="p.id" :person="p" :block-id="blockId" :place-id="place.placeId" />
      <template v-if="shownFar.length">
        <span v-if="place.there.length" class="place__line"><v-tooltip activator="parent" location="top">{{ $t('tonight.places.connected') }}</v-tooltip></span>
        <TonightPerson v-for="p in shownFar" :key="p.id" far :person="p" :block-id="blockId" :place-id="place.placeId" :why="whyOf(p)" />
      </template>
      <button v-if="hidden.length" type="button" class="bare place__more" :aria-label="$t('tonight.showAll')" @click="emit('open')">
        <span>+{{ hidden.length }}</span>
        <v-tooltip activator="parent" location="top" max-width="300">{{ hidden.map(p => p.name).join(', ') }}</v-tooltip>
      </button>
    </div>
  </article>
</template>

<script setup lang="ts">
import { revealWarnings } from '~~/types/bigWorld'
import { firstName } from '~~/types/names'
import type { TonightPlace } from '~~/types/tonight'

/** A place the party may walk into: picture on top, faces below. The height never changes. */
const props = defineProps<{ place: TonightPlace, blockId: number, next?: boolean, open?: boolean }>()
const emit = defineEmits<{ open: [] }>()
const story = useStoryBoardStore()
const store = useTonightStore()
const world = useWorldStore()
const openEntry = useOpenEntry()
const { title, image, icon, whyOf } = useTonightPlace(() => props.place)

const warned = computed(() => props.place.scenes.some(b => revealWarnings(b.id, world.truths).length > 0))
const off = computed(() => props.place.scenes.length > 0 && props.place.scenes.every(b => b.skipped))
// One row of faces, as many as this width has room for. If someone doesn't fit, the last spot is the +
const root = ref<HTMLElement | null>(null)
const { width } = useFit(root, 1)
const inside = computed(() => (width.value || 300) - 12 - (props.place.there.length && props.place.connected.length ? 9 : 0))
const slots = computed(() => Math.max(2, Math.floor(inside.value / 70)))
const slot = computed(() => Math.min(84, Math.floor(inside.value / slots.value)))
const everyone = computed(() => [...props.place.there, ...props.place.connected])
const room = computed(() => (everyone.value.length > slots.value ? slots.value - 1 : slots.value))
const shownThere = computed(() => props.place.there.slice(0, room.value))
const shownFar = computed(() => props.place.connected.slice(0, Math.max(0, room.value - props.place.there.length)))
const hidden = computed(() => everyone.value.slice(room.value))

const into = ref(false)
function over(e: DragEvent) {
  if (!props.place.placeId || !e.dataTransfer?.types.includes('application/x-person')) return
  e.preventDefault()
  into.value = true
}
function drop(e: DragEvent) {
  into.value = false
  const id = Number(e.dataTransfer?.getData('application/x-person'))
  if (id && props.place.placeId) store.setHere(props.blockId, props.place.placeId, id, true)
}
</script>

<style scoped>
.place {
  position: relative;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  border-radius: 14px;
  outline: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
.place:hover,
.place--open {
  outline: 2px solid rgba(var(--v-theme-on-surface), 0.4);
}
.place--next {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.place--into {
  outline: 3px dashed rgb(var(--v-theme-success));
}
.place--off {
  opacity: 0.45;
}
.place__pic {
  position: relative;
  display: grid;
  place-items: center;
  height: 126px;
  color: #fff;
  background: color-mix(in srgb, rgb(var(--v-theme-primary)) 18%, #16171f) center 40% / cover;
  cursor: pointer;
}
.place__blank {
  opacity: 0.4;
}
.place__pic strong {
  position: absolute;
  inset: auto 0 0;
  padding: 38px 12px 8px;
  font-size: 17px;
  line-height: 1.2;
  text-shadow: 0 1px 5px #000;
  background: linear-gradient(transparent, rgba(12, 13, 20, 0.92));
}
.place__kind {
  position: absolute;
  top: 8px;
  left: 8px;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  color: #e8d9bd;
  background: rgba(14, 15, 24, 0.8);
  border-radius: 50%;
}
.place__pcs {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  gap: 4px;
  align-items: center;
}
.place__pcs button {
  height: 32px;
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgba(14, 15, 24, 0.8);
}
.place__warn {
  filter: drop-shadow(0 1px 3px #000);
}
.place__who {
  display: flex;
  align-items: flex-start;
  height: 96px;
  padding: 10px 6px 0;
  overflow: hidden;
}
.place__who > :not(.place__line) {
  flex: none;
  width: var(--slot);
  min-width: 0;
  max-width: none;
  padding: 0 3px;
}
.place__line {
  flex: none;
  align-self: center;
  width: 1px;
  height: 56px;
  margin: 0 4px 12px;
  background: rgba(var(--v-theme-on-surface), 0.25);
}
.place__more {
  display: grid;
  justify-items: center;
}
.place__more span {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 50%;
}
.place__more:hover span {
  background: rgba(var(--v-theme-on-surface), 0.18);
}
</style>
