import { lookFor } from '~~/types/looks'
import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'

/** One colour per kind of entry, the same everywhere (shown in the theme's tone). The DM can change them. */
const color = (kind: EntityPreviewType) => lookFor('kinds', kind)!.color
export const ENTITY_COLORS: Readonly<Record<EntityPreviewType, string>> = {
  get npc() { return color('npc') },
  get player() { return color('player') },
  get location() { return color('location') },
  get item() { return color('item') },
  get faction() { return color('faction') },
  get lore() { return color('lore') },
  get quest() { return color('quest') },
}

/** The gold "!" on anything a quest needs */
export const QUEST_ITEM_COLOR = '#e0ac3b'

/** Little link counts on the list cards: the color of the kind they lead to */
export const COUNT_LOOKS: Record<string, { icon: string, color: string }> = {
  'relations': { icon: 'mdi-account-group', get color() { return ENTITY_COLORS.npc } },
  'npcs': { icon: 'mdi-account', get color() { return ENTITY_COLORS.npc } },
  'owners': { icon: 'mdi-account', get color() { return ENTITY_COLORS.npc } },
  'members': { icon: 'mdi-account-group', get color() { return ENTITY_COLORS.npc } },
  'characters': { icon: 'mdi-account-group', get color() { return ENTITY_COLORS.npc } },
  'items': { icon: 'mdi-sword', get color() { return ENTITY_COLORS.item } },
  'locations': { icon: 'mdi-map-marker', get color() { return ENTITY_COLORS.location } },
  'factions': { icon: 'mdi-shield', get color() { return ENTITY_COLORS.faction } },
  'memberships': { icon: 'mdi-shield', get color() { return ENTITY_COLORS.faction } },
  // A faction's relations are other factions
  'faction.relations': { icon: 'mdi-handshake', get color() { return ENTITY_COLORS.faction } },
  'lore': { icon: 'mdi-book-open-variant', get color() { return ENTITY_COLORS.lore } },
  'players': { icon: 'mdi-account-star', get color() { return ENTITY_COLORS.player } },
  'documents': { icon: 'mdi-file-document', color: '#8a94a0' },
  'images': { icon: 'mdi-image', color: '#8a94a0' },
}

/** The same colors by the database's type name ("NPC", "Location" …) or the short one; grey for anything else */
export function kindColor(type: string | null | undefined): string {
  if (type === 'session') return '#4f8fe0'
  return ENTITY_COLORS[type?.toLowerCase() as EntityPreviewType] ?? '#888888'
}
