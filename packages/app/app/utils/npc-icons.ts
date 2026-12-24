import { lookFor } from '~~/types/looks'

// Central NPC icon and color mappings
// Used by NpcCard.vue, NpcEditDialog.vue, and other NPC-related components

export function getNpcTypeIcon(type: string): string {
  return lookFor('npcTypes', type)?.icon ?? 'mdi-account'
}

export function getNpcStatusIcon(status: string): string {
  const icons: Record<string, string> = {
    alive: 'mdi-heart-pulse',
    dead: 'mdi-skull',
    missing: 'mdi-magnify',
    imprisoned: 'mdi-handcuffs',
    unknown: 'mdi-help-circle',
    undead: 'mdi-skull-outline',
    cursed: 'mdi-ghost',
    petrified: 'mdi-diamond-stone',
    polymorphed: 'mdi-swap-horizontal',
    possessed: 'mdi-ghost',
    banished: 'mdi-exit-run',
    sleeping: 'mdi-sleep',
    retired: 'mdi-home-account',
    charmed: 'mdi-heart',
    paralyzed: 'mdi-human-handsdown',
    blinded: 'mdi-eye-off',
    deafened: 'mdi-ear-hearing-off',
    diseased: 'mdi-virus',
    insane: 'mdi-head-alert',
    exiled: 'mdi-account-arrow-right',
    hiding: 'mdi-eye-off-outline',
    traveling: 'mdi-walk',
    unconscious: 'mdi-sleep',
    resurrected: 'mdi-account-convert',
  }
  return icons[status] || 'mdi-account'
}

export function getNpcStatusColor(status: string): string {
  const colors: Record<string, string> = {
    alive: 'success',
    dead: 'error',
    missing: 'warning',
    imprisoned: 'error',
    unknown: 'grey',
    undead: 'purple',
    cursed: 'purple',
    petrified: 'grey',
    polymorphed: 'info',
    possessed: 'purple',
    banished: 'error',
    sleeping: 'info',
    retired: 'grey',
    charmed: 'pink',
    paralyzed: 'warning',
    blinded: 'warning',
    deafened: 'warning',
    diseased: 'warning',
    insane: 'purple',
    exiled: 'error',
    hiding: 'info',
    traveling: 'info',
    unconscious: 'warning',
    resurrected: 'success',
  }
  return colors[status] || 'grey'
}

const STATUS_TONES: Record<string, string> = { success: '#3fa777', error: '#d9534f', warning: '#d19a2a', info: '#4f8fe0', purple: '#9575cd', pink: '#c05f8e', grey: '#8a8f98' }

/** One icon and colour that say who's alive, dead or missing, before the theme's tone */
export function npcStatusLook(status: string): { icon: string, color: string } {
  if (status === 'alive') return { icon: 'mdi-account', color: STATUS_TONES.success! }
  if (status === 'missing' || status === 'unknown') return { icon: 'mdi-help-circle', color: STATUS_TONES.warning! }
  return { icon: getNpcStatusIcon(status), color: STATUS_TONES[getNpcStatusColor(status)]! }
}

/** Nobody has said how they are: an empty outline, so green stays "alive" */
export const NO_STATUS_LOOK = { icon: 'mdi-account-outline', color: STATUS_TONES.grey! }
