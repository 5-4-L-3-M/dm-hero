<template>
  <!-- Legendary actions, legendary resistances, lair actions, phases -->
  <v-sheet rounded border class="pa-3 boss-panel">
    <div class="d-flex align-center mb-2">
      <v-icon color="amber-darken-2" class="mr-2">mdi-crown</v-icon>
      <span class="text-body-large font-weight-medium">{{ $t('encounters.boss.title') }}</span>
      <v-spacer />
      <v-btn v-if="participant.boss" size="x-small" variant="text" icon="mdi-close" :title="$t('encounters.boss.remove')" @click="emit('update', null)" />
    </div>

    <template v-if="boss">
      <!-- Legendary actions: click a pip to spend it; they come back on its turn -->
      <div class="d-flex align-center ga-2 mb-2 flex-wrap">
        <span class="text-body-medium boss-label">{{ $t('encounters.boss.actions') }}</span>
        <v-icon
          v-for="n in boss.actions_max"
          :key="`a${n}`"
          class="pip"
          :color="n <= boss.actions_max - boss.actions_used ? 'amber-darken-2' : 'grey'"
          @click="spend('actions_used', n <= boss.actions_max - boss.actions_used ? 1 : -1)"
        >
          {{ n <= boss.actions_max - boss.actions_used ? 'mdi-hexagon' : 'mdi-hexagon-outline' }}
        </v-icon>
        <v-btn size="x-small" variant="text" icon="mdi-minus" @click="setMax('actions_max', -1)" />
        <v-btn size="x-small" variant="text" icon="mdi-plus" @click="setMax('actions_max', 1)" />
      </div>

      <!-- Legendary resistances -->
      <div class="d-flex align-center ga-2 mb-2 flex-wrap">
        <span class="text-body-medium boss-label">{{ $t('encounters.boss.resistances') }}</span>
        <v-icon
          v-for="n in boss.resist_max"
          :key="`r${n}`"
          class="pip"
          :color="n <= boss.resist_max - boss.resist_used ? 'red-darken-1' : 'grey'"
          @click="spend('resist_used', n <= boss.resist_max - boss.resist_used ? 1 : -1)"
        >
          {{ n <= boss.resist_max - boss.resist_used ? 'mdi-shield' : 'mdi-shield-outline' }}
        </v-icon>
        <v-btn size="x-small" variant="text" icon="mdi-minus" @click="setMax('resist_max', -1)" />
        <v-btn size="x-small" variant="text" icon="mdi-plus" @click="setMax('resist_max', 1)" />
      </div>

      <!-- Lair actions -->
      <v-switch
        :model-value="hasLair"
        :label="$t('encounters.boss.lair')"
        color="brown"
        density="compact"
        hide-details
        class="mb-2"
        @update:model-value="v => emit('toggleLair', !!v)"
      />

      <!-- Phases -->
      <div class="text-body-medium mb-1">{{ $t('encounters.boss.phases') }}</div>
      <div class="d-flex flex-wrap ga-1 mb-1">
        <v-chip
          v-for="(ph, i) in boss.phases"
          :key="i"
          size="small"
          :variant="i === boss.phase ? 'flat' : 'outlined'"
          :color="i === boss.phase ? 'amber-darken-2' : undefined"
          closable
          @click="emit('update', { ...boss, phase: i })"
          @click:close="removePhase(i)"
        >
          {{ i + 1 }}. {{ ph }}
        </v-chip>
      </div>
      <v-text-field
        v-model="newPhase"
        :placeholder="$t('encounters.boss.addPhase')"
        density="compact"
        variant="outlined"
        hide-details
        append-inner-icon="mdi-plus"
        @keydown.enter="addPhase"
        @click:append-inner="addPhase"
      />
    </template>
  </v-sheet>
</template>

<script setup lang="ts">
import type { BossState, EncounterParticipant } from '~~/types/encounter'

const props = defineProps<{
  participant: EncounterParticipant
  hasLair: boolean
}>()

const emit = defineEmits<{
  update: [boss: BossState | null]
  toggleLair: [on: boolean]
}>()

const EMPTY: BossState = { actions_max: 3, actions_used: 0, resist_max: 0, resist_used: 0, lair: false, phases: [], phase: 0 }
const boss = computed<BossState>(() => props.participant.boss ?? EMPTY)
const newPhase = ref('')

function spend(key: 'actions_used' | 'resist_used', delta: number) {
  const max = key === 'actions_used' ? boss.value.actions_max : boss.value.resist_max
  emit('update', { ...boss.value, [key]: Math.min(max, Math.max(0, boss.value[key] + delta)) })
}
function setMax(key: 'actions_max' | 'resist_max', delta: number) {
  const max = Math.min(10, Math.max(0, boss.value[key] + delta))
  const usedKey = key === 'actions_max' ? 'actions_used' : 'resist_used'
  emit('update', { ...boss.value, [key]: max, [usedKey]: Math.min(max, boss.value[usedKey]) })
}
function addPhase() {
  const v = newPhase.value.trim()
  if (!v) return
  emit('update', { ...boss.value, phases: [...boss.value.phases, v] })
  newPhase.value = ''
}
function removePhase(i: number) {
  const phases = boss.value.phases.filter((_, j) => j !== i)
  emit('update', { ...boss.value, phases, phase: Math.min(boss.value.phase, Math.max(0, phases.length - 1)) })
}
</script>

<style scoped>
.boss-panel {
  border-color: rgba(255, 160, 0, 0.5) !important;
}
.boss-label {
  min-width: 140px;
}
.pip {
  cursor: pointer;
}
</style>
