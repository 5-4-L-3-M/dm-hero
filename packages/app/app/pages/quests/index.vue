<template>
  <v-container fluid>
    <div v-if="!campaignStore.activeCampaignIdNumber" class="text-center py-16">
      <v-icon icon="mdi-script-text" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>
    <template v-else>
      <UiPageHeader :title="$t('quests.title')" icon="mdi-script-text" :color="ENTITY_COLORS.quest" />
      <QuestBoard />
    </template>
  </v-container>
</template>

<script setup lang="ts">
import QuestBoard from '~/components/quests/QuestBoard.vue'
import { ENTITY_COLORS } from '~/utils/entityColors'

/** The quest board on its own page; it's also a tab of the Story page */
const campaignStore = useCampaignStore()
</script>
