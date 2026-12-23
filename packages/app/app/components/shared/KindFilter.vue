<template>
  <div v-if="options.length > 1" class="kinds" role="group" :aria-label="$t('common.filter')">
    <button v-for="o in options" :key="o.key" type="button" class="bare kinds__pill" :class="{ 'kinds__pill--on': model === o.key }" :style="{ '--kind': tone(o.color) }" :aria-pressed="model === o.key" @click="model = model === o.key ? null : o.key">
      <v-icon size="16">{{ o.icon }}</v-icon>{{ o.label }}<small>{{ o.n }}</small>
    </button>
  </div>
</template>

<script setup lang="ts">
import type { KindOption } from '~/composables/useKindFilter'

/** A row of colored pills: click one to see only that kind, click it again for all */
defineProps<{ options: KindOption[] }>()
const model = defineModel<string | null>({ required: true })
const tone = useThemeTone()
</script>

<style scoped>
.kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.kinds__pill {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 3px 11px;
  font-size: 13.5px;
  line-height: 1.5;
  border: 1px solid color-mix(in srgb, var(--kind) 45%, transparent);
  border-radius: 15px;
  transition: background-color 0.15s;
}
.kinds__pill .v-icon {
  color: var(--kind);
}
.kinds__pill small {
  opacity: 0.65;
}
.kinds__pill:hover {
  background: color-mix(in srgb, var(--kind) 14%, transparent);
}
.kinds__pill--on {
  font-weight: 700;
  background: color-mix(in srgb, var(--kind) 30%, transparent);
  border-color: var(--kind);
}
</style>
