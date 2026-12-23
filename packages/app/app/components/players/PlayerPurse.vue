<template>
  <div class="purse">
    <!-- The pouch gets rounder with more in it; the coins are the numbers -->
    <span class="purse__pouch" :style="{ '--pouch': tone('#a9713f') }">
      <svg viewBox="0 0 48 52" width="46" height="50" aria-hidden="true">
        <path :d="full ? 'M17 15 C6 22 2 32 4 41 C5 48 13 50 24 50 C35 50 43 48 44 41 C46 32 42 22 31 15 Z' : 'M18 15 C11 23 9 33 10 42 C11 48 16 50 24 50 C32 50 37 48 38 42 C39 33 37 23 30 15 Z'" class="purse__bag" />
        <path d="M17 15 C14 10 12 6 11 3 L19 6 L24 2 L29 6 L37 3 C36 6 34 10 31 15 Z" class="purse__bag" />
        <path d="M15 15 H33 M31 15 C36 17 37 21 35 25 M33 15 C38 15 41 18 41 21" class="purse__string" />
      </svg>
      <v-tooltip activator="parent" location="top">{{ $t('purse.total') }}: {{ formatCoins(total, denominations) }}</v-tooltip>
    </span>
    <v-menu v-for="d in denominations" :key="d.code" v-model="open[d.code]" :close-on-content-click="false" location="bottom">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare coin" :class="{ 'coin--none': !coins[d.code] }" :style="{ '--coin': COINS[d.code.toLowerCase()] ?? '#c9a45a' }" :aria-label="$t('purse.change', { coin: d.code, count: coins[d.code] ?? 0 })" @click="text = ''; bad = false">
          <span class="coin__face">{{ (coins[d.code] ?? 0).toLocaleString() }}</span>
          <span class="coin__code">{{ d.code.toLowerCase() }}</span>
        </button>
      </template>
      <v-card border elevation="8" class="pa-3 till" :style="{ '--coin': COINS[d.code.toLowerCase()] ?? '#c9a45a' }">
        <input v-model="text" class="bare till__box" :class="{ 'till__box--bad': bad }" inputmode="numeric" autocomplete="off" :placeholder="$t('party.amount')" :aria-label="$t('purse.change', { coin: d.code, count: coins[d.code] ?? 0 })" @input="bad = false" @vue:mounted="focusLater" @keydown.enter.prevent.stop="apply(d.code)" />
        <span class="till__code">{{ d.code.toLowerCase() }}</span>
        <button type="button" class="bare till__act till__act--get" @click="apply(d.code, '+')"><v-icon size="18">mdi-plus</v-icon>{{ $t('purse.get') }}</button>
        <button type="button" class="bare till__act till__act--spend" @click="apply(d.code, '-')"><v-icon size="18">mdi-minus</v-icon>{{ $t('purse.spend') }}</button>
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import type { VNode } from 'vue'
import { formatCoins, purseAfter, purseTotal, type Denomination, type Purse } from '~~/types/coins'
import { COINS } from '~/utils/gameTerms'

/** The one home for a champion's coins. Click a coin: type an amount, then got it or spent it. */
const props = defineProps<{ playerId: number }>()
const emit = defineEmits<{ changed: [] }>()
const tone = useThemeTone()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const denominations = ref<Denomination[]>([])
const coins = ref<Purse>({})
const open = ref<Record<string, boolean>>({})
const text = ref('')
const bad = ref(false)
const total = computed(() => purseTotal(coins.value, denominations.value))
const full = computed(() => Object.values(coins.value).reduce((n, c) => n + c, 0) >= 20)

async function load() {
  if (!props.playerId) return
  const id = props.playerId
  const result = await $fetch<{ coins: Purse, denominations: Denomination[] }>(`/api/players/${id}/coins`).catch(() => null)
  if (!result || id !== props.playerId) return
  denominations.value = result.denominations
  coins.value = { ...result.coins }
}

/** The menu moves the focus while it opens, so ask for it right after */
function focusLater(node: VNode) {
  setTimeout(() => (node.el as HTMLInputElement | null)?.focus(), 60)
}

/** Typing +5, -3 or 12 and Enter works too; not enough of one coin breaks a bigger one */
async function apply(code: string, sign = '') {
  const typed = text.value.trim()
  const next = purseAfter(coins.value, code, sign ? sign + typed.replace(/^[+\-–−]/, '') : typed, denominations.value)
  if (!next) {
    bad.value = true
    return
  }
  const before = coins.value
  coins.value = next
  open.value[code] = false
  try {
    await $fetch(`/api/players/${props.playerId}/coins`, { method: 'PUT', body: { coins: next } })
    emit('changed')
  }
  catch {
    coins.value = before
    snackbar.error(t('party.saveFailed'))
  }
}

watch(() => props.playerId, load, { immediate: true })
defineExpose({ reload: load })
</script>

<style scoped>
.purse {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.purse__bag {
  fill: color-mix(in srgb, var(--pouch) 55%, transparent);
  stroke: var(--pouch);
  stroke-width: 1.8;
  stroke-linejoin: round;
}
.purse__string {
  fill: none;
  stroke: rgb(var(--v-theme-on-surface));
  stroke-width: 1.8;
  stroke-linecap: round;
  opacity: 0.7;
}
.coin {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  cursor: pointer;
}
.coin__face {
  display: grid;
  place-items: center;
  min-width: 42px;
  height: 42px;
  padding: 0 8px;
  font-size: 15px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: #2a2118;
  border-radius: 21px;
  background: var(--coin);
  box-shadow: inset 0 0 0 2px var(--coin), inset 0 0 0 3.5px rgba(0, 0, 0, 0.28);
  transition: transform 0.2s;
}
.coin__code {
  font-size: 12px;
  font-weight: 700;
  opacity: 0.75;
}
.coin--none .coin__face {
  color: rgba(var(--v-theme-on-surface), 0.55);
  background: transparent;
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--coin) 60%, transparent);
}
.coin:hover .coin__face,
.coin[aria-expanded='true'] .coin__face {
  transform: translateY(-3px);
}
.coin:focus-visible .coin__face {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.till {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  display: flex;
}
.till__box {
  width: 104px;
  height: 38px;
  padding: 0 10px;
  font-size: 17px;
  font-weight: 700;
  border-radius: 8px;
  border: 2px solid color-mix(in srgb, var(--coin) 75%, transparent);
}
.till__box--bad {
  border-color: rgb(var(--v-theme-error));
}
.till__code {
  font-weight: 700;
}
.till__act {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 38px;
  padding: 0 12px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  border-radius: 8px;
}
.till__act--get {
  background: rgba(var(--v-theme-success), 0.25);
}
.till__act--spend {
  background: rgba(var(--v-theme-error), 0.22);
}
.till__act:hover {
  filter: brightness(1.2);
}
</style>
