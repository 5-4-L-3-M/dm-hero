<template>
  <span v-if="parts.length" class="rolls">
    <button v-for="(p, i) in parts" :key="i" type="button" class="bare rolls__one" :disabled="!p.dice" :style="{ '--c': tone(lookOf(p).color) }" @click="emit('roll', p)">
      <v-icon size="16">{{ lookOf(p).icon }}</v-icon>{{ p.label }}
      <v-tooltip v-if="p.dice" activator="parent" location="top">{{ $t('statblock.clickToRoll') }}</v-tooltip>
    </button>
  </span>
</template>

<script setup lang="ts">
import type { RollPart } from '~~/types/statblock'
import { DAMAGE } from '~/utils/gameTerms'

/** The numbers of an attack or ability, each in its own color; the ones with dice roll on click */
defineProps<{ parts: RollPart[] }>()
const emit = defineEmits<{ roll: [part: RollPart] }>()
const tone = useThemeTone()
const lookOf = (p: RollPart) => p.kind === 'hit' ? { icon: 'mdi-target', color: '#d19a2a' } : p.kind === 'dc' ? { icon: 'mdi-shield-half-full', color: '#4f8fe0' } : DAMAGE[p.damageType ?? ''] ?? { icon: 'mdi-dice-multiple', color: '#d9534f' }
</script>

<style scoped>
.rolls {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}
.rolls__one {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 11px 2px 8px;
  font-size: 0.9rem;
  font-weight: 600;
  border-radius: 13px;
  background: color-mix(in srgb, var(--c) 22%, transparent);
}
.rolls__one:not(:disabled) {
  cursor: pointer;
}
.rolls__one:not(:disabled):hover {
  background: color-mix(in srgb, var(--c) 42%, transparent);
}
.rolls__one .v-icon {
  color: var(--c);
}
</style>
