// What kind of thing an item is, for the bag's filters. Uses the item's own type;
// most items never get one, so the name is read next.

export const ITEM_KINDS = ['weapon', 'armor', 'clothes', 'potion', 'tool', 'treasure', 'other'] as const
export type ItemKind = typeof ITEM_KINDS[number]

/** Color and icon per kind; `type` is what gets saved on the item when you pick the kind by hand */
export const ITEM_KIND_LOOKS: Record<ItemKind, { color: string, icon: string, type: string }> = {
  weapon: { color: '#d9534f', icon: 'mdi-sword', type: 'weapon' },
  armor: { color: '#4f8fe0', icon: 'mdi-shield', type: 'armor' },
  clothes: { color: '#b07cd8', icon: 'mdi-tshirt-crew', type: 'clothing' },
  potion: { color: '#3fa777', icon: 'mdi-bottle-tonic', type: 'potion' },
  tool: { color: '#c0764a', icon: 'mdi-hammer-wrench', type: 'tool' },
  treasure: { color: '#d19a2a', icon: 'mdi-treasure-chest', type: 'treasure' },
  other: { color: '#8a94a0', icon: 'mdi-package-variant-closed', type: 'mundane' },
}

const BY_TYPE: Record<string, ItemKind> = {
  weapon: 'weapon', ammunition: 'weapon', staff: 'weapon',
  armor: 'armor', shield: 'armor', helmet: 'armor',
  clothing: 'clothes', cloak: 'clothes', robe: 'clothes', boots: 'clothes', gloves: 'clothes', belt: 'clothes',
  potion: 'potion', poison: 'potion', alchemical: 'potion', food: 'potion', drink: 'potion',
  tool: 'tool', instrument: 'tool', container: 'tool', bag: 'tool', lantern: 'tool', rope: 'tool', key: 'tool', map: 'tool',
  treasure: 'treasure', gem: 'treasure', jewelry: 'treasure', ring: 'treasure', amulet: 'treasure', currency: 'treasure', figurine: 'treasure', idol: 'treasure',
  mundane: 'other',
}

// Whole words, so "Bowl" is no bow and "Charming" no arm. First hit wins: "Leather Boots" are clothes, "Leather" is armor.
const BY_NAME: Array<[ItemKind, RegExp]> = [
  ['tool', /\b(?:kits?|tools?|supplies|sheath|quiver|scabbard|whetstone)\b/i],
  ['potion', /\b(?:potions?|elixirs?|philters?|antitoxin|poisons?|vials?|oil of|wine|ale|beer|rum|whiske?y|brandy|tea|rations?|bread|cheese|food|herbs?)\b/i],
  ['clothes', /\b(?:clothes|clothing|outfit|gown|dress|cloak|robes?|boots?|shoes?|gloves?|hats?|hood|mask|shirt|coat|jacket|vest|corset|skirt|trousers|pants|belt|scarf|costume|uniform|cape)\b/i],
  ['weapon', /\b(?:\w*sword|dagger|knife|knives|\w*axe|\w*bow|bolts?|arrows?|mace|\w*hammer|spear|lance|halberd|glaive|pike|trident|javelins?|rapier|scimitar|whip|sling|club|quarterstaff|staff|flail|morningstar|pistol|musket|flintlock|rifle|shot|bullets?|cutlass|sickle|blade|darts?)\b/i],
  ['armor', /\b(?:armou?r|shield|helm(?:et)?|chain (?:mail|shirt)|chainmail|breastplate|half plate|plate mail|splint|scale mail|ring mail|studded leather|leather|hide|gauntlets?|bracers?)\b/i],
  ['treasure', /\b(?:coins?|gems?|jewel(?:s|ry|lery)?|necklace|earrings?|rings?|amulet|pendant|brooch|pearls?|diamonds?|ruby|rubies|emeralds?|sapphires?|moonstone|nuggets?|gold|silver|crown|tiara|statuette|idol|locket|bracelet)\b/i],
  ['tool', /\b(?:rope|torch(?:es)?|lantern|lamp|maps?|keys?|telescope|spyglass|compass|crowbar|pouch|bag|backpack|sack|pack|horn|lute|flute|drum|journal|books?|quill|ink|tent|bedroll|tinderbox|shovel|ladder|chain|mirror|pick|grapple|grappling)\b/i],
]

export function itemKind(type: string | null | undefined, name: string): ItemKind {
  const known = type ? BY_TYPE[type.toLowerCase()] : undefined
  if (known) return known
  for (const [kind, words] of BY_NAME) if (words.test(name)) return kind
  return 'other'
}
