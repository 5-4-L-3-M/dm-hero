<template>
  <div v-if="numbers.length" class="nums">
    <component :is="n.roll ? 'button' : 'div'" v-for="n in numbers" :key="n.key" class="nums__one" :class="{ bare: n.roll }" :style="{ '--n': tone(n.color!) }" @click="n.roll && emit('roll', n)">
      <span class="nums__shape"><v-icon size="54">{{ n.icon }}</v-icon><strong>{{ n.text.replace(/\s*(ft|feet|m)\.?$/i, '') }}</strong></span>
      <small>{{ n.label }}</small>
      <v-tooltip v-if="n.small" activator="parent" location="top" max-width="300">{{ n.small }}</v-tooltip>
    </component>
  </div>
</template>

<script setup lang="ts">
import type { EntityFact } from '~/composables/useEntityFacts'

/** The numbers used in play, each with its own shape and color; the ones with dice roll on click */
defineProps<{ numbers: (EntityFact & { roll?: string })[] }>()
const emit = defineEmits<{ roll: [number: EntityFact & { roll?: string }] }>()
const tone = useThemeTone()
</script>

<style scoped>
.nums {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
}
.nums__one {
  text-align: center;
}
.nums__shape {
  position: relative;
  display: grid;
  place-items: center;
}
.nums__shape .v-icon {
  color: color-mix(in srgb, var(--n) 32%, rgb(var(--v-theme-surface)));
}
.nums__shape strong {
  position: absolute;
  font-size: 18px;
  line-height: 1;
  color: color-mix(in srgb, var(--n) 55%, rgb(var(--v-theme-on-surface)));
}
.nums__one small {
  display: block;
  margin-top: -2px;
  font-size: 12px;
  font-weight: 650;
  color: var(--n);
}
button.nums__one:hover .v-icon {
  color: color-mix(in srgb, var(--n) 55%, rgb(var(--v-theme-surface)));
}
</style>
