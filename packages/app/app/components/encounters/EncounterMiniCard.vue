<template>
  <!-- Side-by-side summary: picture, AC, HP, the save that matters, conditions -->
  <v-sheet rounded border class="pa-2 d-flex ga-2 align-start">
    <v-avatar size="44" rounded>
      <v-img v-if="p.entity_image" :src="`/uploads/${p.entity_image}`" cover />
      <v-icon v-else>mdi-account</v-icon>
    </v-avatar>
    <div class="flex-grow-1">
      <div class="font-weight-bold">{{ name }}</div>
      <div class="d-flex flex-wrap ga-1 mt-1">
        <v-chip v-if="p.statblock?.ac != null" size="x-small" prepend-icon="mdi-shield">AC {{ p.statblock.ac }}</v-chip>
        <v-chip v-if="p.max_hp" size="x-small" prepend-icon="mdi-heart">{{ p.current_hp }}/{{ p.max_hp }}</v-chip>
        <v-chip v-if="saveAbility" size="x-small" color="info" variant="tonal">{{ saveAbility }} save {{ save }}</v-chip>
        <v-chip v-if="p.statblock?.spell_dc" size="x-small" color="purple-lighten-2" variant="tonal">DC {{ p.statblock.spell_dc }}</v-chip>
        <v-chip v-if="p.concentration" size="x-small" color="purple-lighten-2" variant="flat">{{ p.concentration }}</v-chip>
        <v-chip v-for="e in p.effects ?? []" :key="e.id" size="x-small" :color="conditionFor(e.name)?.color" :prepend-icon="conditionFor(e.name)?.icon" variant="flat">{{ e.name }}</v-chip>
        <v-chip v-if="p.statblock?.resistances" size="x-small" variant="outlined">Res: {{ p.statblock.resistances }}</v-chip>
        <v-chip v-if="p.statblock?.immunities" size="x-small" variant="outlined">Imm: {{ p.statblock.immunities }}</v-chip>
      </div>
    </div>
  </v-sheet>
</template>

<script setup lang="ts">
import type { EncounterParticipant } from '~~/types/encounter'
import { conditionFor } from '~~/types/combat-conditions'

const props = defineProps<{ p: EncounterParticipant, saveAbility?: string }>()

const name = computed(() => (props.p.duplicate_index > 0 ? `${props.p.display_name} #${props.p.duplicate_index + 1}` : props.p.display_name))
const save = computed(() => {
  const ab = props.saveAbility
  if (!ab) return ''
  const m = props.p.statblock?.saves?.match(new RegExp(`${ab}\\s*([+-]\\d+)`, 'i'))
  if (m) return m[1]
  const score = (props.p.statblock as Record<string, unknown> | null | undefined)?.[ab.toLowerCase()] as number | undefined
  if (score == null) return '?'
  const mod = Math.floor((score - 10) / 2)
  return mod >= 0 ? `+${mod}` : String(mod)
})
</script>
