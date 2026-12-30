import { OVERVIEW_TAB, withEntryCard, type EntryCardConfig } from '~~/types/dashboard'

/** Any entry or written page as a card on a dashboard the DM picks */
export function usePutOnDashboard() {
  const dash = useDashboardStore()
  const campaign = useCampaignStore()
  const snackbar = useSnackbarStore()
  const { t } = useI18n()
  const tabs = computed(() => dash.tabs.filter(d => d.id !== OVERVIEW_TAB).map(d => ({ ...d, name: d.name ?? t(`dashboardBoards.tabs.${d.id}`) })))
  const load = async () => {
    const id = campaign.activeCampaignIdNumber
    if (id) await dash.loadTabs(id).catch(() => {})
  }
  async function put(board: { id: string, name: string }, config: EntryCardConfig) {
    try {
      await dash.load(campaign.activeCampaignIdNumber, board.id, true)
      const now = dash.layouts[board.id] ?? []
      const next = withEntryCard(now, config)
      if (next !== now) await dash.save(board.id, next)
      snackbar.success(t(next === now ? 'dashboardBoards.already' : 'dashboardBoards.added', { name: board.name }))
    }
    catch {
      snackbar.error(t('playerBoard.saveError'))
    }
  }
  return { tabs, load, put }
}
