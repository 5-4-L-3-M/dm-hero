<template>
  <!-- What the god may use right now, lit up to where the step (and a thin veil) allows -->
  <div v-if="path.steps.length" class="loud" :style="{ '--god': god ? tone(god.color) : 'rgb(var(--v-theme-primary))' }">
    <span v-for="n in LOUD.length - 1" :key="n" class="loud__one" :class="{ 'loud__one--on': n <= now }"><v-icon size="17">{{ LOUD_ICONS[n] }}</v-icon>{{ $t(`champions.loud.${LOUD[n]}`) }}</span>
    <span v-if="thin >= 2" class="loud__veil"><v-icon size="16">mdi-curtains</v-icon>{{ $t('champions.thin') }}</span>
  </div>
</template>

<script setup lang="ts">
import { LOUD, LOUD_ICONS, type ChampionPath } from '~~/types/champions'

const props = defineProps<{ path: ChampionPath }>()
const store = useWorldStore()
const tone = useThemeTone()
const { thin, loudNow } = useChampionPlace()
const god = computed(() => store.godOf(props.path.god_id))
const now = computed(() => loudNow(props.path))
</script>

<style scoped>
.loud {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.loud__one {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 10px;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.2);
  opacity: 0.5;
}
.loud__one--on {
  opacity: 1;
  font-weight: 700;
  border-color: transparent;
  background: color-mix(in srgb, var(--god) 30%, transparent);
}
.loud__veil {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  opacity: 0.75;
}
</style>
