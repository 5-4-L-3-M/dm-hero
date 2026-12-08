<template>
  <!-- Running log of the fight, newest first -->
  <v-card variant="outlined">
    <div class="d-flex align-center px-3 py-2 cursor-pointer" @click="open = !open">
      <v-icon size="18" class="mr-2">mdi-script-text-outline</v-icon>
      <span class="text-body-large font-weight-medium">{{ $t('encounters.log.title') }}</span>
      <span class="text-body-small text-medium-emphasis ml-2">{{ clean.length }}</span>
      <v-spacer />
      <v-icon>{{ open ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
    </div>
    <div v-if="open" class="log-body px-3 pb-3">
      <div v-if="!clean.length" class="text-body-medium text-medium-emphasis">{{ $t('encounters.log.empty') }}</div>
      <template v-for="(e, i) in newestFirst" :key="e.id">
        <div v-if="i === 0 || newestFirst[i - 1]!.round !== e.round" class="log-round">{{ $t('encounters.round') }} {{ e.round }}</div>
        <div class="log-line">
          <span class="log-dot" :style="{ background: COLORS[e.kind] ?? '#9E9E9E' }" />
          <span class="font-weight-bold mr-1">{{ e.actor }}</span>
          <span>{{ e.text }}</span>
        </div>
      </template>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import type { CombatLogEntry } from '~~/types/encounter'

const props = defineProps<{ entries: CombatLogEntry[] }>()
const open = ref(true)
const clean = computed(() => (Array.isArray(props.entries) ? props.entries.filter(e => e && typeof e === 'object' && 'text' in e) : []))
const newestFirst = computed(() => [...clean.value].reverse())
const COLORS: Record<string, string> = {
  action: '#E57373', spell: '#B39DDB', hit: '#66BB6A', miss: '#9E9E9E', damage: '#EF5350', heal: '#26A69A', condition: '#FF8A65', note: '#90A4AE',
}
</script>

<style scoped>
.log-body {
  max-height: 320px;
  overflow-y: auto;
}
.log-round {
  font-size: 11px;
  font-weight: 800;
  text-transform: uppercase;
  opacity: 0.6;
  margin: 8px 0 2px;
}
.log-line {
  display: flex;
  align-items: baseline;
  font-size: 14px;
  line-height: 1.5;
}
.log-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 4px;
  margin-right: 8px;
  transform: translateY(-1px);
}
</style>
