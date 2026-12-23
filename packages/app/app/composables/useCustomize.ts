import { applyCustom, changedLooks, lookFor, LOOKS, type Custom, type Look, type LookGroup } from '~~/types/looks'

const WORDS: Partial<Record<LookGroup, string>> = { weather: 'calendar.weather.types', times: 'party.times', npcTypes: 'npcs.types', kinds: 'customize.kinds' }

/** The DM's own names, colors and pictures, and saving them */
export function useCustomize() {
  const { t, te } = useI18n()
  const custom = useState<Custom>('customize', () => ({}))

  function nameOf(group: LookGroup, look: Pick<Look, 'key' | 'name'>): string {
    const word = `${WORDS[group]}.${look.key}`
    return look.name || (WORDS[group] && te(word) ? t(word) : look.key)
  }
  /** Name, picture and color for a key; one that was removed since still gets its key as a name */
  function look(group: LookGroup, key: string): Look & { label: string } {
    const l = lookFor(group, key) ?? { key, icon: group === 'npcTypes' ? 'mdi-account' : 'mdi-help-circle-outline', color: group === 'npcTypes' ? '#9575cd' : '#8a94a0' }
    return { ...l, label: nameOf(group, l) }
  }
  /** What the menus offer */
  const offered = (group: LookGroup) => LOOKS[group].filter(l => !l.hidden).map(l => ({ ...l, label: nameOf(group, l) }))

  async function save(patch: { [K in keyof Custom]: Custom[K] | null }) {
    custom.value = await $fetch<Custom>('/api/customize' as string, { method: 'PATCH', body: patch })
    applyCustom(custom.value)
  }
  const saveLooks = (group: LookGroup, looks: Look[]) => save({ [group]: changedLooks(group, looks) })
  return { custom, look, offered, nameOf, save, saveLooks }
}
