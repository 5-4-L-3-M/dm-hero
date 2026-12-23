<template>
  <v-container fluid>
    <div v-if="!campaignStore.activeCampaignIdNumber" class="text-center py-16">
      <v-icon icon="mdi-script-text" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">{{ $t('story.noCampaign') }}</h2>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">{{ $t('nav.chooseCampaign') }}</v-btn>
    </div>
    <template v-else>
      <h1 class="text-headline-medium font-weight-bold mb-3"><v-icon icon="mdi-script-text" size="30" class="mr-2" color="primary" />{{ $t('quests.title') }}</h1>
      <QuestBoard />
    </template>
  </v-container>
</template>

<script setup lang="ts">
import QuestBoard from '~/components/quests/QuestBoard.vue'

/** The quest board on its own page; it's also a tab of the Story page */
const campaignStore = useCampaignStore()
</script>
