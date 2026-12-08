<template>
  <!-- Timer controls for one condition or effect -->
  <v-card min-width="260" max-width="320">
    <v-card-title class="text-body-large pb-1">{{ effect.name }}</v-card-title>
    <v-card-text class="pt-0">
      <div v-if="rule" class="text-body-small text-medium-emphasis mb-2">{{ rule }}</div>
      <div v-if="sourceName" class="text-body-small mb-2">
        <v-icon size="14" color="purple-lighten-2">mdi-head-flash</v-icon>
        {{ $t('encounters.combat.keptUpByName', { name: sourceName }) }}
      </div>

      <!-- Timer -->
      <div class="d-flex align-center ga-2 mb-2">
        <v-text-field
          :model-value="effect.duration_type === 'rounds' ? effect.remaining_rounds : null"
          type="number"
          min="0"
          :label="$t('encounters.combat.roundsLeft')"
          :placeholder="$t('encounters.combat.noTimer')"
          density="compact"
          variant="outlined"
          hide-details
          style="max-width: 130px;"
          @change="(e: Event) => setRounds(Number((e.target as HTMLInputElement).value))"
        />
        <v-btn v-if="effect.duration_type === 'rounds'" size="small" variant="text" @click="clearTimer">{{ $t('encounters.combat.noTimer') }}</v-btn>
      </div>
      <div v-if="effect.duration_type === 'rounds'" class="d-flex flex-wrap ga-1 mb-2">
        <v-btn size="small" variant="tonal" @click="setRounds(rounds - 1)">−1</v-btn>
        <v-btn size="small" variant="tonal" @click="setRounds(rounds + 1)">+1</v-btn>
        <v-btn size="small" variant="tonal" @click="setRounds(rounds * 2)">×2</v-btn>
        <v-btn size="small" variant="tonal" @click="setRounds(Math.ceil(rounds / 2))">½</v-btn>
        <v-btn size="small" variant="tonal" :prepend-icon="effect.paused ? 'mdi-play' : 'mdi-pause'" @click="emit('update', { paused: !effect.paused })">
          {{ effect.paused ? $t('encounters.combat.resume') : $t('encounters.combat.pause') }}
        </v-btn>
      </div>

      <v-text-field
        :model-value="effect.note || ''"
        :label="$t('encounters.combat.effectNote')"
        density="compact"
        variant="outlined"
        hide-details
        @change="(e: Event) => emit('update', { note: (e.target as HTMLInputElement).value })"
      />
    </v-card-text>
    <v-card-actions>
      <v-spacer />
      <v-btn color="error" variant="tonal" prepend-icon="mdi-close" @click="emit('remove')">{{ $t('encounters.combat.endEffect') }}</v-btn>
    </v-card-actions>
  </v-card>
</template>

<script setup lang="ts">
import type { EncounterEffect } from '~~/types/encounter'

const props = defineProps<{
  effect: EncounterEffect
  rule?: string
  sourceName?: string | null
}>()

const emit = defineEmits<{
  update: [updates: Partial<EncounterEffect>]
  remove: []
}>()

const rounds = computed(() => props.effect.remaining_rounds ?? 0)

function setRounds(n: number) {
  if (!Number.isFinite(n)) return
  const r = Math.max(0, Math.round(n))
  if (r === 0) {
    emit('remove')
    return
  }
  emit('update', { duration_type: 'rounds', remaining_rounds: r, duration_rounds: Math.max(r, props.effect.duration_rounds ?? 0) })
}

function clearTimer() {
  emit('update', { duration_type: 'infinite', remaining_rounds: null, duration_rounds: null, paused: false })
}
</script>
