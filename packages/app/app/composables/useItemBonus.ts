import type { ItemBonus } from '~~/types/item-bonus'

/** "STR 19", "+1 Saves", "+2 Stealth" */
export function useItemBonus() {
  const { t, te } = useI18n()
  function bonusName(key: string): string {
    if (te(`itemBonus.keys.${key}`)) return t(`itemBonus.keys.${key}`)
    if (key.startsWith('save_')) return t('itemBonus.saveOf', { ability: t(`itemBonus.keys.${key.slice(5)}`) })
    return t(`statPresets.dnd5e.${key.replace(/_(.)/g, (_m, c: string) => c.toUpperCase())}`)
  }
  const bonusText = (b: ItemBonus) => (b.set ? `${bonusName(b.key)} ${b.n}` : `${b.n > 0 ? '+' : '−'}${Math.abs(b.n)} ${bonusName(b.key)}`)
  return { bonusName, bonusText }
}
