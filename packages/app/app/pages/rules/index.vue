<template>
  <v-container fluid>
    <UiPageHeader :title="$t('nav.rules')" icon="mdi-book-open-page-variant" color="#4f8fe0">
      <v-text-field v-model="search" :placeholder="tab === 'checks' ? $t('rules.doing') : $t('rules.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details clearable />
      <template #actions>
        <v-tabs v-model="tab" color="primary" density="comfortable">
          <v-tab value="checks" prepend-icon="mdi-dice-d20-outline">{{ $t('rules.checks') }}</v-tab>
          <v-tab value="conditions" prepend-icon="mdi-alert-circle-outline">{{ $t('party.conditions') }}</v-tab>
          <v-tab value="rulings" prepend-icon="mdi-gavel">{{ $t('rules.rulings') }}</v-tab>
          <v-tab value="book" prepend-icon="mdi-text-box-multiple-outline">{{ $t('rules.book') }}</v-tab>
        </v-tabs>
      </template>
    </UiPageHeader>

    <RulesChecks v-if="tab === 'checks'" :search="search ?? ''" />

    <RulesConditions v-else-if="tab === 'conditions'" :search="search ?? ''" />

    <RulesRulings v-else-if="tab === 'rulings'" :search="search ?? ''" />

    <SharedDmReferencePanel v-else :search="search ?? ''" />
  </v-container>
</template>

<script setup lang="ts">
/** Rules: which roll to ask for, what a condition does, what was ruled before, and the DM Screen. */
const route = useRoute()
const TABS = ['checks', 'conditions', 'rulings', 'book']
const tab = ref(TABS.includes(String(route.query.tab)) ? String(route.query.tab) : 'checks')
const search = ref<string | null>('')
</script>
