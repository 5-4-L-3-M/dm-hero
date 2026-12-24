/** The page that lies over the map in OBS */
export function usePlayerPageUrl() {
  const campaign = useCampaignStore()
  const { origin } = useRequestURL()
  return computed(() => `${origin}/display/player?campaign=${campaign.activeCampaignIdNumber}`)
}
