<template>
  <a
    v-if="previewType && id"
    class="entity-link"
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
    <slot>{{ name }}</slot>
  </a>
  <span v-else><slot>{{ name }}</slot></span>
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
}>()

const tabs = useEntityTabsStore()
const peek = useEntityPeekStore()
const hover = useHoverCardStore()
const tone = useThemeTone()

const previewType = computed(() => toPreviewType(props.type))

function openEntity(event: Event) {
  if (!previewType.value || !props.id) return
  hover.out()
  const el = event.currentTarget as HTMLElement | null
  // Docked dialogs sit beside the side panel, so open there instead of a popup
  const insideDialog = !!el?.closest('.v-overlay__content') && !el?.closest('.docked-dialog')
  if (insideDialog) peek.show(previewType.value, props.id)
  else tabs.open(previewType.value, props.id, props.name ?? '', event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.button === 1))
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
</style>
