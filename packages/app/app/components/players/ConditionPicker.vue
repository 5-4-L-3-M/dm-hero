<template>
  <div>
    <!-- What they have now -->
    <div class="conds">
      <span v-for="c in has" :key="c.key" class="cond" :style="{ '--cond': tone(c.color) }">
        <v-icon size="17">{{ c.icon }}</v-icon>{{ c.name }}
        <button type="button" class="bare cond__x" :aria-label="$t('party.removeCondition', { name: c.name })" @click="party.toggleCondition(id, c.key)"><v-icon size="16">mdi-close</v-icon></button>
        <v-tooltip activator="parent" location="top" max-width="280">{{ c.rule }}</v-tooltip>
      </span>
      <button type="button" class="bare conds__add" :aria-expanded="picking" @click="picking = !picking">
        <v-icon size="17">{{ picking ? 'mdi-chevron-up' : 'mdi-plus' }}</v-icon>{{ picking ? $t('party.doneEditing') : $t('party.addCondition') }}
      </button>
    </div>
    <!-- All of them, quiet until picked -->
    <div v-if="picking" class="tiles">
      <button
        v-for="c in CONDITIONS.filter(x => !x.hidden || on.includes(x.key))"
        :key="c.key"
        type="button"
        class="bare tile"
        :class="{ 'tile--on': on.includes(c.key) }"
        :style="{ '--cond': tone(c.color) }"
        :aria-pressed="on.includes(c.key)"
        @click="party.toggleCondition(id, c.key)"
      >
        <v-icon size="20">{{ c.icon }}</v-icon><span>{{ c.name }}</span>
        <v-tooltip activator="parent" location="top" max-width="280">{{ c.rule }}</v-tooltip>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CONDITIONS } from '~~/types/combat-conditions'

/** A champion's conditions: the ones they have as labels, the rest behind one button */
const props = defineProps<{ id: number }>()
const party = usePartyStore()
const tone = useThemeTone()
const picking = ref(false)
const on = computed(() => party.byId(props.id)?.conditions ?? [])
const has = computed(() => CONDITIONS.filter(c => on.value.includes(c.key)))
</script>

<style scoped>
.conds {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cond,
.conds__add {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  font-size: 14px;
  font-weight: 700;
  border-radius: 16px;
}
.cond {
  padding-right: 4px;
  color: rgb(var(--v-theme-on-surface));
  background: color-mix(in srgb, var(--cond) 38%, rgb(var(--v-theme-surface)));
}
.cond__x {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  cursor: pointer;
  border-radius: 50%;
}
.cond__x:hover {
  background: rgba(var(--v-theme-on-surface), 0.18);
}
.conds__add {
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.conds__add:hover {
  background: rgba(var(--v-theme-on-surface), 0.16);
}
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
  gap: 6px;
  margin-top: 10px;
}
.tile {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 9px;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.tile .v-icon {
  color: var(--cond);
}
.tile:hover {
  background: color-mix(in srgb, var(--cond) 18%, transparent);
}
.tile--on,
.tile--on:hover {
  font-weight: 700;
  background: color-mix(in srgb, var(--cond) 42%, transparent);
}
.tile--on .v-icon {
  color: inherit;
}
</style>
