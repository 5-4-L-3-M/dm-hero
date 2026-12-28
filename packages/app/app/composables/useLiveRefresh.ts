/**
 * Bumped when data changed behind the page's back (Claude, the connector, the
 * in-app assistant). Shared stores reload by themselves; a component that
 * fetched its own data watches `version` and loads again.
 */
export function useLiveRefresh() {
  const version = useState<number>('live-refresh-version', () => 0)

  async function refreshAll() {
    const id = useCampaignStore().activeCampaignIdNumber
    if (!id) return
    const story = useStoryBoardStore()
    const rep = useReputationStore()
    await Promise.allSettled([
      usePartyStore().load(id),
      useCardsStore().campaignId === id ? useCardsStore().load(id, true) : Promise.resolve(),
      useEntitiesStore().refetchLoaded(id),
      story.campaignId === id && story.board ? story.reload() : Promise.resolve(),
      useTonightStore().campaignId === id ? useTonightStore().load(id) : Promise.resolve(),
      useWorldStore().campaignId === id ? useWorldStore().load(id, true) : Promise.resolve(),
      usePlayerBoardStore().campaignId === id ? usePlayerBoardStore().load(id, true) : Promise.resolve(),
      useQuestItemsStore().campaignId === id ? useQuestItemsStore().load(id, true) : Promise.resolve(),
      rep.load(id, true),
      usePinboardStore().fetchPins(id),
      useNotesStore().fetchNotes(id),
      useEncounterStore().activeEncounter ? useEncounterStore().refreshParticipants() : Promise.resolve(),
    ])
    version.value++
  }

  return { version: readonly(version), refreshAll }
}
