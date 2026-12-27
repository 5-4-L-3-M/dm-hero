<template>
  <div ref="box" class="faces" :class="{ 'faces--full': card.full }" :style="{ '--cols': cols }">
    <div v-for="f in shown" :key="`${f.type}${f.id}`" class="cell" :style="{ '--kind': kindColor(f) }">
      <button
        type="button"
        class="bare face"
        :aria-label="f.ring ? `${f.name}, ${$t('dashboardBoards.cards.sessionNpcs.met')}` : f.name"
        @click="$emit('open', f)"
        @pointerenter="over(f, $event)"
        @pointerleave="hover.out()"
      >
        <span class="face__pic" :class="{ 'face__pic--ring': f.ring, 'face__pic--thing': !isPerson(f) }">
          <img v-if="f.image" :src="`/uploads/${f.image}`" alt="" loading="lazy" />
          <v-icon v-else-if="!isPerson(f)" size="26">{{ f.icon ?? iconOf(f) }}</v-icon>
          <span v-else class="face__initials">{{ initials(f.name) }}</span>
          <span v-if="notAlive(f)" class="face__badge"><SharedEntityIcon :id="f.id" type="npc" size="13" /></span>
        </span>
        <span class="face__name">{{ f.name }}</span>
      </button>
      <button v-if="pickable" type="button" class="bare cell__pick" :class="{ 'cell__pick--add': !f.on }" :aria-label="$t(f.on ? 'dashboardBoards.cards.sessionNpcs.takeOff' : 'dashboardBoards.cards.sessionNpcs.putOn', { name: f.name })" @click="$emit('pick', f)">
        <v-icon size="13">{{ f.on ? 'mdi-close' : 'mdi-plus' }}</v-icon>
        <v-tooltip activator="parent" location="top">{{ $t(f.on ? 'dashboardBoards.cards.sessionNpcs.takeOff' : 'dashboardBoards.cards.sessionNpcs.putOn', { name: f.name }) }}</v-tooltip>
      </button>
    </div>
    <button v-if="addLabel" type="button" class="bare face face--add" @click="$emit('add')">
      <span class="face__pic"><v-icon size="24">mdi-plus</v-icon></span>
      <span class="face__name">{{ addLabel }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ENTITY_COLORS } from '~/utils/entityColors'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { toPreviewType } from '~/stores/entityTabs'

/** Portraits with names under them, as many as fit. People are round, places and things square. */
export interface Face { id: number, type: string, name: string, image: string | null, ring?: boolean, icon?: string | null, color?: string | null, on?: boolean }
const props = defineProps<{
  faces: Face[]
  /** a corner button: × for faces that are `on` the list, + for the others */
  pickable?: boolean
  /** a + tile after the last face */
  addLabel?: string
}>()
defineEmits<{ open: [face: Face], pick: [face: Face], add: [] }>()
const card = useBoardCard()
const hover = useHoverCardStore()
const story = useStoryBoardStore()
const tone = useThemeTone()
const box = ref<HTMLElement | null>(null)
const { cols, count } = useFit(box, 98, 84)
const shown = computed(() => (card.full ? props.faces : props.faces.slice(0, Math.max(1, count.value - (props.addLabel ? 1 : 0)))))
watchEffect(() => {
  card.hidden = props.faces.length - shown.value.length
})
// The face under the mouse may just have gone: its card goes too
watch(() => shown.value.map(f => f.id).join(), () => hover.out())

const kindOf = (f: Face) => toPreviewType(f.type)
const isPerson = (f: Face) => kindOf(f) === 'npc' || kindOf(f) === 'player'
const kindColor = (f: Face) => tone(f.color ?? (kindOf(f) ? ENTITY_COLORS[kindOf(f)!] : '#8a8f98'))
const iconOf = (f: Face) => (kindOf(f) ? ENTITY_PREVIEW_CONFIG[kindOf(f)!].icon : 'mdi-folder-multiple')
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]!.toUpperCase()).join('')
function notAlive(f: Face) {
  const status = kindOf(f) === 'npc' ? story.entityById(f.id)?.status : null
  return !!status && status !== 'alive'
}
function over(f: Face, event: PointerEvent) {
  const kind = kindOf(f)
  if (kind) hover.over(kind, f.id, event.currentTarget as HTMLElement)
}
</script>

<style scoped>
.faces {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  grid-auto-rows: 98px;
  overflow: clip;
}
.faces--full {
  overflow: visible;
}
.cell {
  position: relative;
  min-width: 0;
}
.cell .face {
  width: 100%;
}
.cell__pick {
  position: absolute;
  top: 0;
  left: calc(50% + 14px);
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  cursor: pointer;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.35);
  border-radius: 50%;
  opacity: 0;
}
.cell:hover .cell__pick,
.cell__pick:focus-visible,
.cell__pick--add {
  opacity: 1;
}
.cell__pick--add {
  color: rgb(var(--v-theme-success));
  border-color: currentcolor;
}
@media (hover: none) {
  .cell__pick {
    opacity: 1;
  }
}
.face--add .face__pic {
  color: rgba(var(--v-theme-on-surface), 0.7);
  background: none;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.3);
  box-shadow: none;
}
.face {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding-top: 4px;
  border-radius: 10px;
}
.face__pic {
  position: relative;
  width: 54px;
  height: 54px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: var(--kind);
  background: color-mix(in srgb, var(--kind) 20%, transparent);
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.14);
  transition: box-shadow 0.15s;
}
.face__pic--thing {
  border-radius: 12px;
}
.face__pic--ring {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 4px rgb(var(--v-theme-success));
}
.face:hover .face__pic,
.face:focus-visible .face__pic {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 4px var(--kind);
}
.face__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
}
.face__initials {
  font-weight: 700;
  font-size: 1rem;
}
.face__badge {
  position: absolute;
  right: -3px;
  bottom: -3px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
}
.face__name {
  max-width: 100%;
  padding: 0 3px;
  font-size: 0.75rem;
  line-height: 1.2;
  text-align: center;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
