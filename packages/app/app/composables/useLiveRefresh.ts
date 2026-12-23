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
      useEntitiesStore().refetchLoaded(id),
      story.campaignId === id && story.board ? story.reload() : Promise.resolve(),
      rep.load(id, true),
      usePinboardStore().fetchPins(id),
      useNotesStore().fetchNotes(id),
      useEncounterStore().activeEncounter ? useEncounterStore().refreshParticipants() : Promise.resolve(),
    ])
    version.value++
  }

  return { version: readonly(version), refreshAll }
}
