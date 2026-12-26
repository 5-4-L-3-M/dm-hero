<template>
  <!-- How the god may speak to them right now: what the step allows, one louder where the veil is thin -->
  <p v-if="path.steps.length && god" class="loud" :style="{ '--god': tone(god.color) }">
    <v-icon size="18">{{ LOUD_ICONS[now] }}</v-icon>{{ $t('champions.reachesBy', { god: god.name, how: $t(`champions.loud.${LOUD[now]}`) }) }}
    <span v-if="thin >= 2" class="loud__veil"><v-icon size="16">mdi-curtains</v-icon>{{ $t('champions.thin') }}</span>
  </p>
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
  gap: 4px 8px;
  margin: 0;
  font-size: 14px;
}
.loud > .v-icon {
  color: var(--god);
}
.loud__veil {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  opacity: 0.75;
}
</style>
