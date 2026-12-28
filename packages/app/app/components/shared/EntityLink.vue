<template>
  <a
    v-if="previewType && id"
    class="entity-link"
    :class="{ 'entity-link--pill': pill }"
    role="button"
    tabindex="0"
    :style="{ '--kind': tone(ENTITY_COLORS[previewType]) }"
    @pointerenter="hover.over(previewType!, id!, $event.currentTarget as HTMLElement)"
    @pointerleave="hover.out()"
    @click.stop.prevent="openEntity"
    @auxclick.middle.stop.prevent="openEntity"
    @mousedown.middle.prevent
    @keydown.enter.stop.prevent="openEntity"
  >
    <template v-if="pill"><img v-if="picture" :src="`/uploads/${picture}`" alt="" loading="lazy" /><SharedEntityIcon v-else :id="id" :type="type" size="15" /></template><slot>{{ name }}</slot><SharedQuestMark v-if="pill && previewType === 'item'" :item-id="id" :size="17" />
  </a>
  <span v-else :class="{ 'entity-link--pill': pill }"><slot>{{ name }}</slot></span>
</template>

<script setup lang="ts">
import { toPreviewType } from '~/stores/entityTabs'
import { ENTITY_COLORS } from '~/utils/entityColors'
import type { EntityPreviewType } from './EntityPreviewDialog.vue'

/**
 * A clickable entry name. Inside a dialog it opens the quick preview on top
 * (the dialog stays put); anywhere else it opens the entry as a tab in the
 * side panel, so you never leave the page you're on. Ctrl+click or the middle button adds
 * the tab without switching to it. Resting on it shows a small card.
 */
const props = defineProps<{
  /** Preview type ("npc") or the database type name ("NPC", "Location" …) */
  type: EntityPreviewType | string | null | undefined
  id: number | null | undefined
  name?: string | null
  /** Standing on its own in a row of tags, not inside a sentence */
  pill?: boolean
}>()

const open = useOpenEntry()
const hover = useHoverCardStore()
const tone = useThemeTone()

const story = useStoryBoardStore()
const picture = computed(() => (props.pill ? story.entityById(props.id)?.image_url : null))
const previewType = computed(() => toPreviewType(props.type))

function openEntity(event: Event) {
  if (!previewType.value || !props.id) return
  hover.out()
  open(previewType.value, props.id, props.name ?? '', event.currentTarget as HTMLElement | null, event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.button === 1))
}
</script>

<style scoped>
.entity-link {
  color: inherit;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-style: dotted;
  text-decoration-color: var(--kind);
  text-underline-offset: 3px;
}
.entity-link:hover,
.entity-link:focus-visible {
  color: var(--kind);
  text-decoration-style: solid;
  outline: none;
}
.entity-link--pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 3px 11px 3px 9px;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.35;
  text-decoration: none;
  border-radius: 14px;
  background: color-mix(in srgb, var(--kind, #8a8f98) 18%, transparent);
  transition: background 0.15s;
}
.entity-link--pill img {
  flex: none;
  width: 22px;
  height: 22px;
  margin: -1px 0 -1px -4px;
  object-fit: cover;
  object-position: 50% 15%;
  border-radius: 50%;
}
.entity-link--pill:hover,
.entity-link--pill:focus-visible {
  color: inherit;
  background: color-mix(in srgb, var(--kind) 34%, transparent);
}
</style>
