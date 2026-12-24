<template>
  <span v-if="pc" class="insp" :class="{ 'insp--stack': stack }">
    <button v-for="n in MAX_INSPIRATION" :key="n" type="button" class="bare insp__star" :class="{ 'insp__star--on': n <= pc.inspiration }" :aria-label="$t(n <= pc.inspiration ? 'party.useInspiration' : 'party.giveInspiration', { name: pc.name })" @click="party.change(id, { inspiration: n <= pc.inspiration ? pc.inspiration - 1 : pc.inspiration + 1 })">
      <v-icon :size="stack ? 15 : 28">{{ n <= pc.inspiration ? 'mdi-star' : 'mdi-star-outline' }}</v-icon>
      <v-tooltip activator="parent" location="bottom">{{ $t(n <= pc.inspiration ? 'party.useInspiration' : 'party.giveInspiration', { name: pc.name.split(' ')[0] }) }}</v-tooltip>
    </button>
  </span>
</template>

<script setup lang="ts">
import { MAX_INSPIRATION } from '~~/types/party-status'

/** Two stars: lit = inspiration to use. One click gives it, one click spends it. */
const props = defineProps<{ id: number, /** Small, one above the other (party bar) */ stack?: boolean }>()
const party = usePartyStore()
const pc = computed(() => party.byId(props.id))
</script>

<style scoped>
.insp {
  display: inline-flex;
  gap: 2px;
}
.insp--stack {
  flex-direction: column;
  gap: 0;
}
.insp__star {
  display: grid;
  place-items: center;
  min-width: 18px;
  min-height: 20px;
  border-radius: 5px;
  color: rgba(var(--v-theme-on-surface), 0.38);
  cursor: pointer;
  transition: color 0.2s, transform 0.15s;
}
.insp__star:hover {
  color: #d19a2a;
  transform: scale(1.15);
}
.insp__star--on {
  color: #e6ab2e;
  filter: drop-shadow(0 0 3px rgba(230, 171, 46, 0.6));
}
.insp__star:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
}
</style>
