<template>
  <div class="d-flex flex-wrap ga-1">
    <v-chip
      v-for="c in CONDITIONS"
      :key="c.key"
      size="small"
      :color="c.color"
      :variant="on.includes(c.key) ? 'flat' : 'outlined'"
      :prepend-icon="c.icon"
      :aria-pressed="on.includes(c.key)"
      @click="party.toggleCondition(id, c.key)"
    >
      {{ c.name }}
      <v-tooltip activator="parent" location="top" max-width="280">{{ c.rule }}</v-tooltip>
    </v-chip>
  </div>
</template>

<script setup lang="ts">
import { CONDITIONS } from '~~/types/combat-conditions'

const props = defineProps<{ id: number }>()
const party = usePartyStore()
const on = computed(() => party.byId(props.id)?.conditions ?? [])
</script>
