<template>
  <v-menu v-model="open" location="bottom start">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare spill" :class="{ 'spill--small': small, 'spill--dot': dot }" :style="{ '--s': tone(now.color) }" :aria-label="`${$t('common.status')}: ${now.label}`" @click.stop @keydown.stop>
        <v-icon :size="dot ? 18 : small ? 14 : 16">{{ now.icon }}</v-icon>
        <v-tooltip v-if="dot" activator="parent" location="top" :disabled="open">{{ now.label }}</v-tooltip>
        <template v-else>{{ now.label }}<v-icon size="14" class="spill__more">mdi-chevron-down</v-icon></template>
      </button>
    </template>
    <div class="srow" @click.stop>
      <button v-for="o in options" :key="o.key" type="button" class="bare srow__one" :class="{ 'srow__one--on': o.key === model }" :style="{ '--s': tone(o.color) }" :aria-pressed="o.key === model" @click="pick(o.key)">
        <v-icon size="26">{{ o.icon }}</v-icon>{{ o.label }}
      </button>
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import type { StatusOption } from '~/composables/useStatusLooks'

/** Where something stands. Click it, click the new one, done. */
const props = defineProps<{ options: StatusOption[], small?: boolean, /** Just its symbol, for tight rows */ dot?: boolean, /** What it says when nothing is set yet */ empty?: string, /** Click the current one again to take it off */ clearable?: boolean }>()
const model = defineModel<string>({ required: true })
const open = ref(false)
const tone = useThemeTone()
const now = computed(() => props.options.find(o => o.key === model.value) ?? { key: model.value, label: model.value || props.empty || '–', icon: 'mdi-help-circle-outline', color: '#8a8f98' })
function pick(key: string) {
  open.value = false
  if (key !== model.value) model.value = key
  else if (props.clearable) model.value = ''
}
</script>

<style scoped>
.spill {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  padding: 3px 7px 3px 10px;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.4;
  color: color-mix(in srgb, var(--s) 75%, rgb(var(--v-theme-on-surface)));
  white-space: nowrap;
  background: color-mix(in srgb, var(--s) 20%, transparent);
  border-radius: 14px;
  transition: background-color 0.15s;
}
.spill:hover,
.spill:focus-visible {
  background: color-mix(in srgb, var(--s) 36%, transparent);
}
.spill--small {
  padding: 1px 5px 1px 8px;
  font-size: 12.5px;
}
.spill--dot {
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  background: none;
  border-radius: 50%;
}
.spill__more {
  opacity: 0.6;
}
.srow {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-width: min(480px, 92vw);
  padding: 8px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid color-mix(in srgb, rgb(var(--v-theme-on-surface)) 18%, transparent);
  border-radius: 12px;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
}
.srow__one {
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: center;
  min-width: 74px;
  padding: 8px 8px 6px;
  font-size: 12.5px;
  border-radius: 9px;
}
.srow__one .v-icon {
  color: var(--s);
}
.srow__one:hover,
.srow__one:focus-visible {
  background: color-mix(in srgb, var(--s) 20%, transparent);
}
.srow__one--on {
  font-weight: 700;
  background: color-mix(in srgb, var(--s) 28%, transparent);
}
</style>
