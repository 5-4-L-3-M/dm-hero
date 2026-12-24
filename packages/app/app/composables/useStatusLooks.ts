import { NPC_STATUSES } from '~~/types/npc'
import { BEAT_STATUSES, BEAT_STATUS_LOOKS, QUEST_STATUSES, QUEST_STATUS_ICONS, QUEST_STATUS_TONES } from '~~/types/story'
import { npcStatusLook } from '~/utils/npc-icons'

export interface StatusOption { key: string, label: string, icon: string, color: string }

/** Every status with its word, picture and color, for the pills you click to change */
export function useStatusLooks() {
  const { t } = useI18n()
  const beats = computed<StatusOption[]>(() => BEAT_STATUSES.map(key => ({ key, label: t(`story.beatStatus.${key}`), ...BEAT_STATUS_LOOKS[key] })))
  const quests = computed<StatusOption[]>(() => QUEST_STATUSES.map(key => ({ key, label: t(`quests.statuses.${key}`), icon: QUEST_STATUS_ICONS[key], color: QUEST_STATUS_TONES[key] })))
  const people = computed<StatusOption[]>(() => NPC_STATUSES.map(key => ({ key, label: t(`npcs.statuses.${key}`), ...npcStatusLook(key) })))
  return { beats, quests, people }
}
