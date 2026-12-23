<template>
  <!-- The pack fills up with what they carry -->
  <div class="load" :style="{ '--load': `rgb(var(--v-theme-${color}))` }">
    <svg viewBox="0 0 44 50" width="42" height="48" aria-hidden="true">
      <clipPath :id="uid"><path :d="PACK" /></clipPath>
      <rect x="0" :y="50 - 40 * fill" width="44" height="50" class="load__fill" :clip-path="`url(#${uid})`" />
      <path :d="PACK" class="load__line" />
      <path d="M15 11 V7 C15 2 29 2 29 7 V11 M12 32 H32 V43 H12 Z M12 36 H32 M20 36 V39 H24 V36 M5 24 H39" class="load__line" />
    </svg>
    <div class="load__side">
      <div class="load__num">
        <strong>{{ shown(carried) }}</strong><template v-if="thresholds"> / {{ shown(thresholds.capacity) }}</template>
        <span v-if="warning" class="load__warn"><v-icon size="15">{{ warning === 'near' ? 'mdi-weight' : loadStatusIcon(warning) }}</v-icon>{{ $t(`inventory.warning.${warning}`) }}</span>
      </div>
      <CarryLoadBar v-if="thresholds" :carried="carried" :thresholds="thresholds" :status="status" compact />
      <span v-else class="text-body-small text-medium-emphasis">{{ $t('inventory.noStrength') }}</span>
    </div>
    <v-tooltip v-if="thresholds" activator="parent" location="bottom" max-width="320">
      <div v-if="status !== 'normal' && status !== 'unknown'" class="font-weight-bold mb-1">{{ $t(`inventory.effect.${status}`) }}</div>
      <div>{{ $t('inventory.encumberedAt', { weight: shown(thresholds.encumbered) }) }}</div>
      <div>{{ $t('inventory.heavyAt', { weight: shown(thresholds.heavy) }) }}</div>
      <div>{{ $t('inventory.maxAt', { weight: shown(thresholds.capacity) }) }}</div>
    </v-tooltip>
  </div>
</template>

<script setup lang="ts">
import CarryLoadBar from '~/components/players/CarryLoadBar.vue'
import { loadStatus, loadWarning, type CarryThresholds } from '~~/types/inventory'

/** What they carry against what they can: a pack that fills, a bar, and a word only when it matters */
const props = defineProps<{ carried: number, strength: number | null, thresholds: CarryThresholds | null }>()
const { formatWeight, weightUnit } = useUnits()
const uid = useId()
const PACK = 'M10 11 H34 C39 13 40 18 40 24 V43 C40 47 38 49 34 49 H10 C6 49 4 47 4 43 V24 C4 18 5 13 10 11 Z'
const shown = (lb: number) => formatWeight(lb) || `0 ${weightUnit.value}`
const status = computed(() => loadStatus(props.carried, props.strength, props.thresholds?.bonus ?? 0))
const warning = computed(() => loadWarning(props.carried, props.thresholds))
const color = computed(() => (warning.value === 'near' ? 'warning' : status.value === 'heavy' || status.value === 'over' ? 'error' : status.value === 'encumbered' ? 'warning' : 'success'))
const fill = computed(() => (props.thresholds?.capacity ? Math.min(1, props.carried / props.thresholds.capacity) : 0))
</script>

<style scoped>
.load {
  display: flex;
  align-items: center;
  gap: 12px;
}
.load__fill {
  fill: color-mix(in srgb, var(--load) 65%, transparent);
  transition: y 0.4s;
}
.load__line {
  fill: none;
  stroke: rgba(var(--v-theme-on-surface), 0.65);
  stroke-width: 1.7;
  stroke-linejoin: round;
}
.load__side {
  flex: 1;
  min-width: 0;
}
.load__num {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 24px;
  margin-bottom: 5px;
  font-size: 14px;
}
.load__num strong {
  font-size: 17px;
}
.load__warn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  padding: 2px 10px;
  font-size: 13px;
  font-weight: 700;
  border-radius: 12px;
  background: color-mix(in srgb, var(--load) 30%, transparent);
}
</style>
