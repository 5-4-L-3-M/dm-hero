import { countObjectives, type QuestObjective } from '~~/types/story'

/** "1 of 9 objectives done", or with missed ones "1 done, 1 missed, 7 to go" */
export function useQuestSteps() {
  const { t } = useI18n()
  return (list: QuestObjective[]) => {
    const n = countObjectives(list)
    return n.missed ? t('quests.stepsMissed', n) : t('quests.objectivesDone', n)
  }
}
