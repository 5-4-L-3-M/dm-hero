import type { Ability } from '~~/types/checks'

/** The same picture for an ability or a check wherever it shows */
export const ABILITY_ICONS: Record<Ability, string> = { str: 'mdi-arm-flex', dex: 'mdi-run-fast', con: 'mdi-heart-flash', int: 'mdi-brain', wis: 'mdi-owl', cha: 'mdi-drama-masks' }
export const CHECK_ICONS: Record<string, string> = {
  'athletics': 'mdi-hiking', 'strength': 'mdi-weight-lifter', 'acrobatics': 'mdi-gymnastics', 'sleight-of-hand': 'mdi-cards-playing-outline', 'stealth': 'mdi-ninja',
  'tools': 'mdi-hammer-wrench', 'constitution': 'mdi-heart-pulse', 'arcana': 'mdi-magic-staff', 'history': 'mdi-script-text-outline', 'investigation': 'mdi-magnify',
  'nature': 'mdi-leaf', 'religion': 'mdi-hands-pray', 'animal-handling': 'mdi-horse-variant', 'insight': 'mdi-head-heart-outline', 'medicine': 'mdi-medical-bag',
  'perception': 'mdi-ear-hearing', 'survival': 'mdi-campfire', 'deception': 'mdi-incognito', 'intimidation': 'mdi-emoticon-angry-outline', 'performance': 'mdi-music', 'persuasion': 'mdi-handshake-outline',
}
