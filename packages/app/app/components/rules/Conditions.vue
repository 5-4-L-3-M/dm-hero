<template>
  <div>
    <div class="cgroups">
      <section v-for="g in groups" :key="g.key" class="tgroup" :style="{ '--ab': tone(g.color) }">
        <h2 class="tgroup__head"><v-icon size="20">{{ g.icon }}</v-icon>{{ $t(`rules.conditionGroups.${g.key}`) }}</h2>
        <div class="tiles">
          <SharedRuleName v-for="c in g.list" :key="c.key" :rule="{ name: c.name, kind: 'condition' }" class="tile ctile" :style="{ '--ab': tone(c.color) }"><v-icon size="30">{{ c.icon }}</v-icon>{{ c.name }}</SharedRuleName>
        </div>
      </section>
    </div>
    <div v-if="!groups.length" class="text-medium-emphasis">{{ $t('rules.noMatch') }}</div>
  </div>
</template>

<script setup lang="ts">
import { CONDITIONS } from '~~/types/combat-conditions'

/** Conditions as pictures, by what they take away: point at one for the short version, click for all of it */
const props = defineProps<{ search: string }>()
const tone = useThemeTone()

const GROUPS = [
  { key: 'act', color: '#d9534f', icon: 'mdi-hand-back-left-off-outline', has: ['incapacitated', 'stunned', 'paralyzed', 'petrified', 'unconscious'] },
  { key: 'move', color: '#e5904b', icon: 'mdi-shoe-print', has: ['grappled', 'restrained', 'prone'] },
  { key: 'sense', color: '#4f8fe0', icon: 'mdi-eye-outline', has: ['blinded', 'deafened', 'invisible'] },
  { key: 'mind', color: '#c05f8e', icon: 'mdi-brain', has: ['charmed', 'frightened'] },
  { key: 'body', color: '#5fa84d', icon: 'mdi-heart-broken-outline', has: ['poisoned', 'exhaustion'] },
]
const groups = computed(() => {
  const words = props.search.toLowerCase().split(/\s+/).filter(Boolean)
  const fit = CONDITIONS.filter(c => !c.hidden && words.every(w => `${c.name} ${c.rule}`.toLowerCase().includes(w)))
  const known = GROUPS.flatMap(g => g.has)
  return [
    ...GROUPS.map(g => ({ ...g, list: g.has.flatMap(k => fit.filter(c => c.key === k)) })),
    { key: 'own', color: '#9575cd', icon: 'mdi-star-outline', list: fit.filter(c => !known.includes(c.key)) },
  ].filter(g => g.list.length)
})
</script>

<style scoped>
.cgroups {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.ctile {
  text-decoration: none;
}
.ctile .v-icon {
  color: var(--ab);
}
</style>
