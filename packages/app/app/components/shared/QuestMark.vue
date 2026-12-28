<template>
  <span v-if="mark" class="qmark" :style="{ '--q': tone(QUEST_ITEM_COLOR) }" role="img" :aria-label="says">
    <v-icon :size="size - 5">mdi-exclamation-thick</v-icon>
    <v-tooltip activator="parent" location="top" max-width="260">{{ says }}</v-tooltip>
  </span>
</template>

<script setup lang="ts">
import { QUEST_ITEM_COLOR } from '~/utils/entityColors'

/** The gold mark on anything a quest needs. Shows nothing on every other item. */
const props = withDefaults(defineProps<{ itemId: number | null | undefined, size?: number }>(), { size: 20 })
const quests = useQuestItemsStore()
const campaign = useCampaignStore()
const tone = useThemeTone()
const { t } = useI18n()
const mark = computed(() => quests.of(props.itemId))
const says = computed(() => (mark.value?.quest_name ? t('questItems.for', { quest: mark.value.quest_name }) : t('questItems.one')))
onMounted(() => quests.load(campaign.activeCampaignIdNumber))
</script>

<style scoped>
.qmark {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: v-bind('`${size}px`');
  height: v-bind('`${size}px`');
  color: #2a2118;
  background: var(--q);
  border-radius: 50%;
}
</style>
