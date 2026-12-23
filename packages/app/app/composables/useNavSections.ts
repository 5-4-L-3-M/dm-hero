import { NAV_SECTIONS, type NavSectionKey } from '~~/types/navigation'

// Same colours everywhere the three areas show up; readable on dark and light themes
const COLORS: Record<NavSectionKey, string> = { play: '#e5704b', prep: '#4f8fe0', wiki: '#3fa777' }
const MORE = ['#b07cd8', '#d19a2a', '#2fa8b5', '#d56a9c']

/** Name and colour of a sidebar section */
export function useNavSections() {
  const { t } = useI18n()
  const isBuiltIn = (id: string): id is NavSectionKey => (NAV_SECTIONS as readonly string[]).includes(id)
  const sectionName = (s: { id: string, name: string | null }) => s.name || (isBuiltIn(s.id) ? t(`nav.sections.${s.id}`) : t('nav.arrange.newSection'))
  const sectionColor = (id: string) => (isBuiltIn(id) ? COLORS[id] : MORE[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % MORE.length]!)
  return { sectionName, sectionColor }
}
