<template>
  <v-dialog :model-value="!!rules.peek" max-width="560" scrollable @update:model-value="rules.peek = null">
    <v-card v-if="rules.peek">
      <v-card-text style="max-height: 70vh"><SharedRuleView :key="rules.peek.name" :rule="rules.peek" /></v-card-text>
      <v-card-actions><v-spacer /><v-btn variant="text" @click="rules.peek = null">{{ $t('common.close') }}</v-btn></v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
/** A spell or ability opened from inside a dialog, on top of it */
const rules = useRulesStore()
</script>
