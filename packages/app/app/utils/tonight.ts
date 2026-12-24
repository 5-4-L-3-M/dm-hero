import type { TonightBlock, TonightKind } from '~~/types/tonight'

export const BOX_COLORS = ['#e5704b', '#d19a2a', '#3fa777', '#2fa8b5', '#4f8fe0', '#9575cd', '#d9534f', '#8a8f98']

const LOOKS: Record<TonightKind, { icon: string, color: string }> = {
  text: { icon: 'mdi-text-box-outline', color: '#8a8f98' },
  champions: { icon: 'mdi-account-star', color: '#d19a2a' },
  scenes: { icon: 'mdi-map-marker', color: '#3fa777' },
  people: { icon: 'mdi-account-group', color: '#2fa8b5' },
  places: { icon: 'mdi-map-marker', color: '#3fa777' },
  notyet: { icon: 'mdi-hand-back-left', color: '#d9534f' },
  ready: { icon: 'mdi-checkbox-marked-circle-outline', color: '#3fa777' },
  clocks: { icon: 'mdi-timer-sand', color: '#e5704b' },
  rulings: { icon: 'mdi-gavel', color: '#9575cd' },
  decisions: { icon: 'mdi-help-rhombus-outline', color: '#4f8fe0' },
  harvest: { icon: 'mdi-sprout', color: '#3fa777' },
}
const NAMED: Record<string, { icon: string, color: string }> = {
  before: { icon: 'mdi-clipboard-text-outline', color: '#d19a2a' },
  town: { icon: 'mdi-sign-text', color: '#9575cd' },
  maybe: { icon: 'mdi-map-marker-question', color: '#d19a2a' },
  ideas: { icon: 'mdi-lightbulb-on-outline', color: '#e3c04f' },
  order: LOOKS.scenes,
}

/** Icon, colour and built-in name of a box */
export function boxLook(b: Pick<TonightBlock, 'kind' | 'config'>): { icon: string, color: string, name: string } {
  const named = b.config.name && NAMED[b.config.name] ? b.config.name : null
  return { ...(named ? NAMED[named]! : LOOKS[b.kind]), name: named ?? b.kind }
}
