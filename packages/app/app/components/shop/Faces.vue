<template>
  <div class="faces" role="radiogroup" :style="{ '--n': Math.min(party.length, 6) }" :aria-label="$t('shop.sellTo')">
    <button v-for="p in party" :key="p.id" type="button" role="radio" class="bare who" :class="{ 'who--on': p.id === picked }" :aria-checked="p.id === picked" @click="picked = p.id">
      <span class="who__pic"><img v-if="p.image" :src="`/uploads/${p.image}`" alt="" /><template v-else>{{ p.name[0] }}</template></span>
      <b>{{ p.name }}</b>
      <small v-if="purses[p.id]">{{ formatCoins(purseTotal(purses[p.id]!, denoms), denoms).split(' ').slice(0, 2).join(' ') }}</small>
    </button>
  </div>
</template>

<script setup lang="ts">
import { formatCoins, purseTotal, type Denomination, type Purse } from '~~/types/coins'

/** The champions in the party bar's order, with what's in their purse */
defineProps<{ party: { id: number, name: string, image: string | null }[], purses: Record<number, Purse>, denoms: Denomination[] }>()
const picked = defineModel<number | null>({ required: true })
</script>

<style scoped>
.faces {
  display: grid;
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  gap: 8px 2px;
}
.who {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 2px;
  min-width: 0;
  line-height: 1.2;
  opacity: 0.6;
  transition: opacity 0.15s;
}
.who:hover,
.who:focus-visible,
.who--on {
  opacity: 1;
}
.who__pic {
  display: grid;
  place-items: center;
  width: min(56px, 100%);
  aspect-ratio: 1;
  margin-bottom: 3px;
  overflow: hidden;
  border: 3px solid transparent;
  border-radius: 50%;
  font-size: 20px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.who--on .who__pic {
  border-color: rgb(var(--v-theme-primary));
}
.who__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
  border-radius: 50%;
}
.who b {
  max-width: 100%;
  font-size: 12.5px;
  overflow-wrap: anywhere;
}
.who small {
  font-size: 12px;
  opacity: 0.75;
}
</style>
