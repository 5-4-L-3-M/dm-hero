import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'

/** One colour per kind of entry, the same everywhere (shown in the theme's tone) */
export const ENTITY_COLORS: Record<EntityPreviewType, string> = {
  npc: '#2fa8b5', player: '#4f8fe0', location: '#3fa777', item: '#d19a2a', faction: '#e5704b', lore: '#9575cd', quest: '#c05f8e',
}

/** Little link counts on the list cards: the color of the kind they lead to */
export const COUNT_LOOKS: Record<string, { icon: string, color: string }> = {
  'relations': { icon: 'mdi-account-group', color: ENTITY_COLORS.npc },
  'npcs': { icon: 'mdi-account', color: ENTITY_COLORS.npc },
  'owners': { icon: 'mdi-account', color: ENTITY_COLORS.npc },
  'members': { icon: 'mdi-account-group', color: ENTITY_COLORS.npc },
  'characters': { icon: 'mdi-account-group', color: ENTITY_COLORS.npc },
  'items': { icon: 'mdi-sword', color: ENTITY_COLORS.item },
  'locations': { icon: 'mdi-map-marker', color: ENTITY_COLORS.location },
  'factions': { icon: 'mdi-shield', color: ENTITY_COLORS.faction },
  'memberships': { icon: 'mdi-shield', color: ENTITY_COLORS.faction },
  // A faction's relations are other factions
  'faction.relations': { icon: 'mdi-handshake', color: ENTITY_COLORS.faction },
  'lore': { icon: 'mdi-book-open-variant', color: ENTITY_COLORS.lore },
  'players': { icon: 'mdi-account-star', color: ENTITY_COLORS.player },
  'documents': { icon: 'mdi-file-document', color: '#8a94a0' },
  'images': { icon: 'mdi-image', color: '#8a94a0' },
}
