import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'

/** One colour per kind of entry, the same everywhere (shown in the theme's tone) */
export const ENTITY_COLORS: Record<EntityPreviewType, string> = {
  npc: '#2fa8b5', player: '#4f8fe0', location: '#3fa777', item: '#d19a2a', faction: '#e5704b', lore: '#9575cd', quest: '#c05f8e',
}
