/** Icon and color for the words that sort an entry: rarity, faction type, alignment, kind of lore. Colors go through the theme's tone. */
export interface Look { icon: string, color: string }

const QUIET = '#8a94a0'

const RARITIES: Record<string, string> = { common: QUIET, uncommon: '#3fa777', rare: '#4f8fe0', very_rare: '#9575cd', legendary: '#d19a2a', artifact: '#d9534f' }
export const rarityLook = (rarity: string): Look => ({ icon: 'mdi-star-four-points', color: RARITIES[rarity] ?? QUIET })

const FACTION_TYPES: Record<string, Look> = {
  guild: { icon: 'mdi-hammer-wrench', color: '#c0764a' },
  government: { icon: 'mdi-bank', color: '#4f8fe0' },
  military: { icon: 'mdi-sword-cross', color: '#d9534f' },
  criminal: { icon: 'mdi-skull', color: '#8e5a9c' },
  religious: { icon: 'mdi-church', color: '#d19a2a' },
  merchant: { icon: 'mdi-cart', color: '#3fa777' },
  arcane: { icon: 'mdi-wizard-hat', color: '#9575cd' },
  secret: { icon: 'mdi-eye-off', color: '#6f7fae' },
  mercenary: { icon: 'mdi-sword', color: '#e5704b' },
  noble: { icon: 'mdi-crown', color: '#c05f8e' },
}
export const factionTypeLook = (type: string): Look => FACTION_TYPES[type] ?? { icon: 'mdi-shield-account', color: '#e5704b' }

const ALIGNMENT_ICONS: Record<string, string> = {
  lawful_good: 'mdi-shield-check', neutral_good: 'mdi-heart', chaotic_good: 'mdi-hand-heart',
  lawful_neutral: 'mdi-scale-balance', true_neutral: 'mdi-minus-circle', chaotic_neutral: 'mdi-dice-multiple',
  lawful_evil: 'mdi-gavel', neutral_evil: 'mdi-skull', chaotic_evil: 'mdi-fire',
}
/** Green is good, red is evil, the rest stays quiet */
export const alignmentLook = (alignment: string): Look => ({
  icon: ALIGNMENT_ICONS[alignment] ?? 'mdi-scale-balance',
  color: alignment.endsWith('good') ? '#3fa777' : alignment.endsWith('evil') ? '#d9534f' : QUIET,
})

const LORE_TYPES: Record<string, Look> = {
  object: { icon: 'mdi-cube', color: '#d19a2a' },
  plant: { icon: 'mdi-flower', color: '#3fa777' },
  place: { icon: 'mdi-map-marker', color: '#3fa777' },
  event: { icon: 'mdi-calendar-star', color: '#e5704b' },
  creature: { icon: 'mdi-paw', color: '#c0764a' },
  concept: { icon: 'mdi-lightbulb', color: '#4f8fe0' },
  magic: { icon: 'mdi-wizard-hat', color: '#9575cd' },
  religion: { icon: 'mdi-church', color: '#c05f8e' },
}
export const loreTypeLook = (type: string): Look => LORE_TYPES[type] ?? { icon: 'mdi-book-open-variant', color: '#9575cd' }
