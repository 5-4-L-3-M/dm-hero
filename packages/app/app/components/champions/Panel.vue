<template>
  <!-- In the side panel: where they stand with their god, and the ways in around here -->
  <SharedPreviewSection v-if="path || goals.length" id="champion" :title="god?.name ?? $t('champions.path')" icon="mdi-shield-crown">
    <div v-if="path?.covered" class="covered"><v-icon size="16">mdi-eye-off</v-icon>{{ $t('champions.covered') }}</div>
    <ChampionsLoud v-if="path?.steps.length" :path="path" class="mb-3" />
    <ChampionsRoad :player-id="id" here compact />
    <v-btn size="small" variant="text" append-icon="mdi-arrow-right" :to="`/champions?who=${id}`">{{ $t('champions.openPage') }}</v-btn>
  </SharedPreviewSection>
</template>

<script setup lang="ts">
const props = defineProps<{ id: number }>()
const store = useWorldStore()
const story = useStoryBoardStore()
const campaign = useCampaignStore()
onMounted(() => {
  store.load(campaign.activeCampaignIdNumber)
  story.load(campaign.activeCampaignIdNumber)
})
const path = computed(() => store.pathOf(props.id))
const god = computed(() => store.godOf(path.value?.god_id))
const goals = computed(() => store.goals.filter(g => g.player_id === props.id && !g.done))
</script>

<style scoped>
.covered {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 13px;
  opacity: 0.7;
}
</style>
