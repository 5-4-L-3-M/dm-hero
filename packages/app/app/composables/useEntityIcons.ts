// Shared icon mappings for entity types

// Item type icons
const ITEM_TYPE_ICONS: Record<string, string> = {
  // Weapons & Armor
  weapon: 'mdi-sword',
  armor: 'mdi-shield',
  ammunition: 'mdi-arrow-projectile-multiple',
  // Magic Items
  potion: 'mdi-bottle-tonic',
  scroll: 'mdi-script-text',
  artifact: 'mdi-star-circle',
  magical: 'mdi-auto-fix',
  // Quest & Special
  quest_item: 'mdi-exclamation-thick',
  key: 'mdi-key-variant',
  map: 'mdi-map',
  // Consumables
  consumable: 'mdi-fire',
  food: 'mdi-food-drumstick',
  drink: 'mdi-glass-mug-variant',
  poison: 'mdi-skull-crossbones',
  // Tools & Equipment
  tool: 'mdi-hammer-wrench',
  lantern: 'mdi-flashlight',
  rope: 'mdi-hook',
  container: 'mdi-package-variant',
  bag: 'mdi-bag-personal',
  // Valuables
  treasure: 'mdi-treasure-chest',
  gem: 'mdi-diamond-stone',
  jewelry: 'mdi-ring',
  currency: 'mdi-currency-usd',
  // Clothing & Accessories
  clothing: 'mdi-tshirt-crew',
  // Materials & Components
  mundane: 'mdi-package-variant-closed',
  component: 'mdi-beaker',
  material: 'mdi-cube-outline',
  // Vehicles & Mounts
  mount: 'mdi-horse',
  vehicle: 'mdi-carriage-passenger-door',
  // Decorative & Religious
  figurine: 'mdi-chess-knight',
  idol: 'mdi-account-box',
  totem: 'mdi-totem-pole',
  relic: 'mdi-cross',
  banner: 'mdi-flag',
  // Magical Objects
  orb: 'mdi-circle',
  horn: 'mdi-bugle',
  mirror: 'mdi-mirror-rectangle',
  crystal: 'mdi-rhombus-medium',
  // Traps & Dangers
  trap: 'mdi-alert-circle',
}

// Location type icons
const LOCATION_TYPE_ICONS: Record<string, string> = {
  // Settlements
  city: 'mdi-city',
  town: 'mdi-home-city',
  village: 'mdi-home-group',
  // Fortifications
  castle: 'mdi-castle',
  fortress: 'mdi-shield-home',
  tower: 'mdi-tower-fire',
  // Underground
  dungeon: 'mdi-gate',
  cave: 'mdi-tunnel',
  mine: 'mdi-pickaxe',
  crypt: 'mdi-coffin',
  // Nature
  forest: 'mdi-pine-tree',
  mountain: 'mdi-image-filter-hdr',
  river: 'mdi-waves',
  lake: 'mdi-water',
  swamp: 'mdi-sprout',
  desert: 'mdi-weather-sunny',
  island: 'mdi-island',
  valley: 'mdi-terrain',
  coast: 'mdi-beach',
  oasis: 'mdi-palm-tree',
  glacier: 'mdi-snowflake',
  volcano: 'mdi-fire',
  canyon: 'mdi-image-filter-hdr',
  plains: 'mdi-grass',
  jungle: 'mdi-tree',
  waterfall: 'mdi-waterfall',
  // Religious
  temple: 'mdi-temple-buddhist',
  shrine: 'mdi-candelabra-fire',
  monastery: 'mdi-church',
  // Ruins & Historic
  ruins: 'mdi-pillar',
  monument: 'mdi-pillar',
  graveyard: 'mdi-grave-stone',
  battlefield: 'mdi-sword-cross',
  arena: 'mdi-stadium',
  // Commerce & Services
  tavern: 'mdi-glass-mug-variant',
  shop: 'mdi-store',
  guild: 'mdi-account-group',
  // Infrastructure
  bridge: 'mdi-bridge',
  road: 'mdi-road-variant',
  lighthouse: 'mdi-lighthouse',
  windmill: 'mdi-wind-turbine',
  quarry: 'mdi-shovel',
  // Residential
  farm: 'mdi-barn',
  manor: 'mdi-home-variant',
  palace: 'mdi-domain',
  // Special
  camp: 'mdi-tent',
  portal: 'mdi-creation',
  // Large regions
  kingdom: 'mdi-crown',
  empire: 'mdi-crown-outline',
  region: 'mdi-map',
  continent: 'mdi-earth',
  world: 'mdi-earth',
  plane: 'mdi-creation',
  realm: 'mdi-shield-crown',
  province: 'mdi-map-marker-radius',
  territory: 'mdi-map-marker-radius-outline',
  // Additional locations
  inn: 'mdi-bed',
  academy: 'mdi-school',
  prison: 'mdi-handcuffs',
  market: 'mdi-cart',
  harbor: 'mdi-anchor',
  library: 'mdi-bookshelf',
  underground: 'mdi-arrow-down-bold-circle',
  district: 'mdi-city-variant',
  smithy: 'mdi-anvil',
  warehouse: 'mdi-warehouse',
  sewers: 'mdi-pipe',
  throne_room: 'mdi-crown',
  barracks: 'mdi-shield-sword',
  stable: 'mdi-horse',
  garden: 'mdi-flower',
  cemetery: 'mdi-grave-stone',
  dock: 'mdi-ferry',
  ship: 'mdi-sail-boat',
  alley: 'mdi-road',
  plaza: 'mdi-fountain',
  outpost: 'mdi-flag-variant',
}

// Location type colors, shown in the theme's tone
const LOCATION_TYPE_COLORS: Record<string, string> = {
  // Settlements - purple tones
  city: '#9575cd',
  town: '#9575cd',
  village: '#9575cd',
  // Fortifications - blue-grey
  castle: '#6f8296',
  fortress: '#6f8296',
  tower: '#6f8296',
  // Underground - brown/dark
  dungeon: '#a5714f',
  cave: '#a5714f',
  mine: '#a5714f',
  crypt: '#8a94a0',
  // Nature - green tones
  forest: '#3fa777',
  mountain: '#8a94a0',
  river: '#4f8fe0',
  lake: '#4f8fe0',
  swamp: '#2fa8b5',
  desert: '#d19a2a',
  island: '#3cb4c4',
  valley: '#3fa777',
  coast: '#55a9dd',
  oasis: '#2fa8b5',
  glacier: '#55a9dd',
  volcano: '#e5704b',
  canyon: '#dc8a3c',
  plains: '#8fae3f',
  jungle: '#3fa777',
  waterfall: '#4f8fe0',
  // Religious - gold/yellow
  temple: '#d19a2a',
  shrine: '#d19a2a',
  monastery: '#d19a2a',
  // Ruins & Historic - grey/brown
  ruins: '#8a94a0',
  monument: '#8a94a0',
  graveyard: '#8a94a0',
  battlefield: '#d9534f',
  arena: '#d9534f',
  // Commerce - teal
  tavern: '#dc8a3c',
  shop: '#2fa8b5',
  guild: '#6478d8',
  // Infrastructure - grey
  bridge: '#8a94a0',
  road: '#8a94a0',
  lighthouse: '#d8b13a',
  windmill: '#a5714f',
  quarry: '#8a94a0',
  // Residential - warm tones
  farm: '#3fa777',
  manor: '#7d6bd0',
  palace: '#7d6bd0',
  // Special
  camp: '#dc8a3c',
  portal: '#c05f8e',
  // Large regions - gold/royal tones
  kingdom: '#d19a2a',
  empire: '#d19a2a',
  region: '#6f8296',
  continent: '#2fa8b5',
  world: '#2fa8b5',
  plane: '#7d6bd0',
  realm: '#d19a2a',
  province: '#6f8296',
  territory: '#6f8296',
  // Additional locations
  inn: '#dc8a3c',
  academy: '#6478d8',
  prison: '#8a94a0',
  market: '#2fa8b5',
  harbor: '#4f8fe0',
  library: '#a5714f',
  underground: '#8a94a0',
  district: '#9575cd',
  smithy: '#dc8a3c',
  warehouse: '#a5714f',
  sewers: '#8a94a0',
  throne_room: '#d19a2a',
  barracks: '#6f8296',
  stable: '#a5714f',
  garden: '#3fa777',
  cemetery: '#8a94a0',
  dock: '#4f8fe0',
  ship: '#4f8fe0',
  alley: '#8a94a0',
  plaza: '#3cb4c4',
  outpost: '#dc8a3c',
}

export function useEntityIcons() {
  /**
   * Get icon for item type
   * @param type - Item type (e.g., 'weapon', 'potion', 'armor')
   * @param fallback - Fallback icon if type not found (default: 'mdi-sword')
   */
  function getItemTypeIcon(type: string | null | undefined, fallback = 'mdi-sword'): string {
    if (!type) return fallback
    return ITEM_TYPE_ICONS[type.toLowerCase()] || fallback
  }

  /**
   * Get icon for location type
   * @param type - Location type (e.g., 'city', 'forest', 'dungeon')
   * @param fallback - Fallback icon if type not found (default: 'mdi-map-marker')
   */
  function getLocationTypeIcon(type: string | null | undefined, fallback = 'mdi-map-marker'): string {
    if (!type) return fallback
    return LOCATION_TYPE_ICONS[type.toLowerCase()] || fallback
  }

  /**
   * Get color for location type
   * @param type - Location type
   * @param fallback - Fallback color if type not found (default: the place color)
   */
  function getLocationTypeColor(type: string | null | undefined, fallback = '#3fa777'): string {
    if (!type) return fallback
    return LOCATION_TYPE_COLORS[type.toLowerCase()] || fallback
  }

  return {
    getItemTypeIcon,
    getLocationTypeIcon,
    getLocationTypeColor,
    ITEM_TYPE_ICONS,
    LOCATION_TYPE_ICONS,
    LOCATION_TYPE_COLORS,
  }
}
