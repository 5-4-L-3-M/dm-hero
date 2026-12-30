<template>
  <!-- The barter counter: theirs on one side, the shop's on the other, and how the two weigh up -->
  <div class="counter">
    <div class="counter__sides">
      <section v-for="s in sides" :key="s.key">
        <h4>{{ s.title }}</h4>
        <p v-if="!s.lines.length" class="counter__empty">{{ $t(`shop.barter.${s.key}Empty`) }}</p>
        <div v-for="l in s.lines" :key="l.id" class="line">
          <ShopArt :icon="l.icon" :image="l.image" :size="26" class="line__art" />
          <span class="line__what">
            <button v-if="l.item_id" type="button" class="bare line__name" @click="openEntry('Item', l.item_id, l.name, $event.currentTarget as HTMLElement)">{{ l.name }}<v-icon size="15" class="ml-1">mdi-information-outline</v-icon></button><b v-else>{{ l.name }}</b>
            <input v-if="typing === `${s.key}-${l.id}`" ref="field" v-model="typed" class="line__type" inputmode="decimal" :aria-label="$t('shop.barter.worth')" @keydown.enter.prevent="typedDone(l)" @keydown.esc.stop.prevent="typing = ''" @blur="typedDone(l)" />
            <button v-else type="button" class="bare line__worth" :class="{ 'line__worth--none': l.each === null }" @click="type(s.key, l)">
              <template v-if="l.each === null">{{ $t('shop.barter.noValue') }}</template><ShopPrice v-else :cp="worthOf(l)" :denoms="denoms" />
              <v-tooltip activator="parent" location="top">{{ $t('shop.barter.worth') }}</v-tooltip>
            </button>
          </span>
          <span class="line__tools">
            <button v-if="s.key === 'give'" type="button" class="bare round" :class="{ 'round--on': l.needed }" :aria-pressed="l.needed" :aria-label="$t('shop.barter.needed')" @click="need(l)"><v-icon size="17">{{ l.needed ? 'mdi-star' : 'mdi-star-outline' }}</v-icon><v-tooltip activator="parent" location="top">{{ $t('shop.barter.needed') }}</v-tooltip></button>
            <button type="button" class="bare round" :aria-label="$t('shop.deal.fewer')" @click="$emit('less', s.key, l.id)"><v-icon size="17">mdi-minus</v-icon></button>
            <b>{{ l.quantity }}</b>
            <button type="button" class="bare round" :aria-label="$t('shop.deal.another')" :disabled="l.quantity >= l.max" @click="l.quantity++"><v-icon size="17">mdi-plus</v-icon></button>
          </span>
        </div>
        <label class="coins"><v-icon size="20" color="#d9a531">mdi-hand-coin</v-icon><input :value="coinText(s.key)" inputmode="decimal" :placeholder="$t('shop.barter.coins')" :aria-label="$t('shop.barter.coins')" @change="setCoins(s.key, $event.target as HTMLInputElement)" @keydown.enter="($event.target as HTMLInputElement).blur()" /></label>
      </section>
    </div>

    <div class="scale">
      <div class="scale__sums"><template v-for="(n, i) in [give, get]" :key="i"><ShopPrice v-if="n" :cp="n" :denoms="denoms" /><b v-else>0</b></template></div>
      <div class="scale__bar"><i :style="{ width: `${give + get ? (give / (give + get)) * 100 : 50}%` }" /></div>
      <b class="scale__says">{{ says }}</b>
      <v-btn v-if="!balance.even && give + get > 0" size="small" variant="tonal" prepend-icon="mdi-scale-balance" @click="evenOut">{{ $t('shop.barter.even') }}</v-btn>
    </div>
    <div v-if="short" class="text-error text-center mb-2">{{ $t('shop.notEnough') }}</div>
    <div class="counter__end">
      <v-btn variant="tonal" color="error" size="large" prepend-icon="mdi-close" :disabled="empty || busy" @click="$emit('reject')">{{ $t('shop.barter.reject') }}</v-btn>
      <v-btn variant="flat" color="success" size="large" prepend-icon="mdi-check" :disabled="empty || short" :loading="busy" @click="$emit('accept')">{{ $t('shop.barter.accept') }}</v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TradeState, TradeThing } from '~/composables/useTrade'
import { bestUnit, formatCoins, parseCoins, type Denomination } from '~~/types/coins'
import { tradeBalance } from '~~/types/shop'

const props = defineProps<{ person: string, denoms: Denomination[], purse: number, busy?: boolean }>()
const trade = defineModel<TradeState>({ required: true })
defineEmits<{ less: [side: 'give' | 'get', id: number], accept: [], reject: [] }>()
const { t } = useI18n()
const openEntry = useOpenEntry()

const sides = computed(() => [
  { key: 'give' as const, title: t('shop.barter.gives', { name: props.person }), lines: trade.value.give },
  { key: 'get' as const, title: t('shop.barter.shopGives'), lines: trade.value.get },
])
const give = computed(() => tradeSum(trade.value.give) + trade.value.give_cp)
const get = computed(() => tradeSum(trade.value.get) + trade.value.get_cp)
const balance = computed(() => tradeBalance(give.value, get.value))
const empty = computed(() => !trade.value.give.length && !trade.value.get.length)
const short = computed(() => trade.value.give_cp > props.purse)
const says = computed(() => {
  if (!give.value && !get.value) return ''
  const amount = formatCoins(Math.abs(balance.value.diff), props.denoms)
  return balance.value.even ? t('shop.barter.isEven') : t(balance.value.diff > 0 ? 'shop.barter.shopWins' : 'shop.barter.theyWin', { name: props.person, amount })
})
const need = (l: TradeThing) => (l.needed = !l.needed)

const main = computed(() => props.denoms.find(d => d.isDefault)?.code ?? 'GP')
const coinText = (key: 'give' | 'get') => (trade.value[`${key}_cp`] ? formatCoins(trade.value[`${key}_cp`], props.denoms) : '')
function setCoins(key: 'give' | 'get', el: HTMLInputElement) {
  trade.value[`${key}_cp`] = Math.max(0, parseCoins(el.value, main.value, props.denoms) ?? 0)
  el.value = coinText(key)
}
/** The lighter side puts coins on top; coins already there on the heavier side go first */
function evenOut() {
  const things = tradeSum(trade.value.give) - tradeSum(trade.value.get)
  trade.value.give_cp = Math.max(0, -things)
  trade.value.get_cp = Math.max(0, things)
}

const typing = ref('')
const typed = ref('')
const field = ref<HTMLInputElement[]>([])
async function type(side: string, l: TradeThing) {
  const p = l.each ? bestUnit(l.each, props.denoms) : null
  typed.value = p ? `${p.amount} ${p.code.toLowerCase()}` : ''
  typing.value = `${side}-${l.id}`
  await nextTick()
  field.value[0]?.focus()
  field.value[0]?.select()
}
function typedDone(l: TradeThing) {
  if (!typing.value) return
  typing.value = ''
  const cp = parseCoins(typed.value, l.each ? bestUnit(l.each, props.denoms).code : main.value, props.denoms)
  if (cp !== null) l.each = cp
}
</script>

<style scoped>
.counter {
  container-type: inline-size;
  padding: 16px;
  background: rgba(var(--v-theme-on-surface), 0.055);
  border-radius: 16px;
}
.counter__sides {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
@container (max-width: 520px) {
  .counter__sides {
    grid-template-columns: 1fr;
  }
}
.counter h4 {
  margin-bottom: 8px;
  font-size: 15px;
}
.counter__empty {
  font-size: 13.5px;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.line {
  display: flex;
  gap: 9px;
  align-items: center;
  padding: 5px 0;
}
.line__art {
  flex: none;
  width: 40px;
  height: 40px;
}
.line__what {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  line-height: 1.25;
}
.line__what > b {
  display: block;
  overflow-wrap: anywhere;
}
.line__name {
  display: block;
  font-weight: 700;
  text-align: left;
}
.line__name:hover {
  text-decoration: underline;
}
.line__worth {
  font-size: 17px;
  border-radius: 6px;
}
.line__worth:hover {
  text-decoration: underline;
}
.line__worth--none {
  padding: 1px 7px;
  font-size: 13px;
  font-weight: 600;
  background: rgba(var(--v-theme-warning), 0.28);
}
.line__type,
.coins input {
  width: 100%;
  min-width: 0;
  padding: 3px 8px;
  color: inherit;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border: 0;
  border-radius: 7px;
  outline: none;
}
.line__type:focus,
.coins input:focus {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}
.line__tools {
  display: flex;
  flex: none;
  gap: 2px;
  align-items: center;
  font-size: 14px;
}
.round {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border-radius: 50%;
}
.round:hover {
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.round:disabled {
  opacity: 0.3;
}
.round--on {
  color: rgb(var(--v-theme-warning));
}
.coins {
  display: flex;
  gap: 9px;
  align-items: center;
  max-width: 210px;
  margin-top: 8px;
}
.scale {
  display: grid;
  gap: 8px;
  justify-items: center;
  padding: 16px 0 14px;
}
.scale__sums {
  display: flex;
  justify-content: space-between;
  width: 100%;
  font-size: 22px;
}
.scale__bar {
  position: relative;
  width: 100%;
  height: 12px;
  overflow: hidden;
  background: #4f82a8;
  border-radius: 99px;
}
.scale__bar i {
  position: absolute;
  inset: 0 auto 0 0;
  background: #d0902f;
  transition: width 0.3s;
}
.scale__bar::after {
  position: absolute;
  inset: 0 auto 0 calc(50% - 1px);
  width: 2px;
  content: '';
  background: rgb(var(--v-theme-surface));
}
.scale__says {
  min-height: 21px;
  font-size: 15px;
  text-align: center;
}
.counter__end {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
</style>
