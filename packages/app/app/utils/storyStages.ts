import type { StoryStage } from '~~/types/story'

/** Where a story sits on the board: icon and color, the same on the piles, the menu and the opened story */
export const STAGE_LOOKS: Record<StoryStage, { icon: string, color: string }> = {
  wall: { icon: 'mdi-view-grid', color: '#4f8fe0' },
  simmer: { icon: 'mdi-pot-steam-outline', color: '#e08a5a' },
  done: { icon: 'mdi-check-circle-outline', color: '#8a94a0' },
}
