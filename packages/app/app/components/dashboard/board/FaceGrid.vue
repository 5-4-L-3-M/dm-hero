<template>
  <div ref="box" class="faces" :class="{ 'faces--full': card.full }" :style="{ '--cols': cols }">
    <button
      v-for="f in shown"
      :key="`${f.type}${f.id}`"
      type="button"
      class="bare face"
      :style="{ '--kind': kindColor(f) }"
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
  </div>
</template>

<script setup lang="ts">
import { ENTITY_COLORS } from '~/utils/entityColors'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { toPreviewType } from '~/stores/entityTabs'

/** Portraits with names under them, as many as fit. People are round, places and things square. */
export interface Face { id: number, type: string, name: string, image: string | null, ring?: boolean, icon?: string | null, color?: string | null }
const props = defineProps<{ faces: Face[] }>()
defineEmits<{ open: [face: Face] }>()
const card = useBoardCard()
const hover = useHoverCardStore()
const story = useStoryBoardStore()
const tone = useThemeTone()
const box = ref<HTMLElement | null>(null)
const { cols, count } = useFit(box, 98, 84)
const shown = computed(() => (card.full ? props.faces : props.faces.slice(0, count.value)))
watchEffect(() => {
  card.hidden = props.faces.length - shown.value.length
})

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
