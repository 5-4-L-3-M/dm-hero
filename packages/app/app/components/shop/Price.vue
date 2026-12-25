<template>
  <span class="price">
    <s v-if="was !== null && was !== cp">{{ bare(was) }}</s>
    <span v-if="cp === 0" class="price__free">{{ $t('shop.free') }}</span>
    <template v-else-if="cp !== null"><span v-for="p in amounts" :key="p.code" class="price__coin" :class="kindOf(p.code)"><b>{{ p.n }}</b> {{ p.code }}</span></template>
    <span v-else-if="note" class="price__words"><span v-for="(p, i) in coinParts(note, denoms)" :key="i" :class="p.code ? ['price__in', kindOf(p.code)] : ''">{{ p.text }}</span></span>
  </span>
</template>

<script setup lang="ts">
import { coinParts, formatCoins, sortDenominations, type Denomination } from '~~/types/coins'

/** An amount in its coins' own colors: gold, silver, copper. Without an amount, the words of the note, coins in them colored too */
const props = withDefaults(defineProps<{ cp: number | null, denoms: Denomination[], note?: string | null, /** The price before haggling or goodwill, struck through */ was?: number | null }>(), { note: null, was: null })

const amounts = computed(() => [...formatCoins(props.cp ?? 0, props.denoms).matchAll(/(\S+) (\S+)/g)].map(m => ({ n: m[1]!, code: m[2]! })))
function bare(cp: number) {
  const text = formatCoins(cp, props.denoms)
  // In the same single coin as the new price, the number says it
  return text.split(' ').length === 2 && amounts.value.length === 1 && text.endsWith(` ${amounts.value[0]!.code}`) ? text.split(' ')[0] : text
}
/** The main coin is gold, whatever it's called; above it platinum, below it silver, then copper */
function kindOf(code: string) {
  const list = sortDenominations(props.denoms)
  const main = Math.max(0, list.findIndex(d => d.isDefault))
  const at = list.findIndex(d => d.code.toLowerCase() === code.toLowerCase()) - main
  return at < 0 ? 'coin-top' : at === 0 ? 'coin-main' : at === 1 ? 'coin-second' : 'coin-third'
}
</script>

<style scoped>
.price {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: center;
  gap: 0 6px;
  font-size: 0.8em;
  line-height: 1.2;
}
.price b {
  font-size: 1.25em;
}
.price s {
  opacity: 0.55;
}
.price__coin {
  white-space: nowrap;
}
.price__free {
  font-size: 1.1em;
  font-weight: 700;
  color: rgb(var(--v-theme-success));
}
.price__words {
  color: rgba(var(--v-theme-on-surface), 0.75);
}
.price__in {
  font-weight: 700;
}
.coin-top {
  color: #a9dbe3;
}
.coin-main {
  color: #f0c75e;
}
.coin-second {
  color: #cfd6e2;
}
.coin-third {
  color: #e0936a;
}
.v-theme--light .coin-top {
  color: #24717d;
}
.v-theme--light .coin-main {
  color: #8f6400;
}
.v-theme--light .coin-second {
  color: #56606f;
}
.v-theme--light .coin-third {
  color: #a34d22;
}
</style>
