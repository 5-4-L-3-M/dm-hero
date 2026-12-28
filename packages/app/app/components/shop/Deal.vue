<template>
  <div class="deal">
    <div class="deal__top">
      <ShopArt :icon="deal.icon" :image="deal.image" :size="46" class="deal__art" />
      <div class="deal__what">
        <button v-if="deal.item_id" type="button" class="bare deal__name" @click="open('Item', deal.item_id, deal.name, $event.currentTarget as HTMLElement)">{{ deal.name }}</button>
        <b v-else class="deal__name">{{ deal.name }}</b>
        <SharedFormattedText v-if="deal.text" :text="deal.text" class="deal__text" />
        <small v-if="deal.note">{{ deal.note }}</small>
      </div>
      <button type="button" class="bare deal__x" :aria-label="$t('common.close')" @click="$emit('close')"><v-icon size="20">mdi-close</v-icon></button>
    </div>

    <div v-if="deal.lock" class="deal__lock" :class="{ 'deal__lock--met': deal.lock.met }"><v-icon size="17">{{ deal.lock.met ? 'mdi-lock-open-variant' : 'mdi-lock' }}</v-icon>{{ deal.lock.text }}</div>

    <!-- Before a quest item changes hands: say so -->
    <div v-if="quests.of(deal.item_id)" class="deal__lock deal__quest"><SharedQuestMark :item-id="deal.item_id" />{{ quests.of(deal.item_id)!.quest_name ? $t('questItems.for', { quest: quests.of(deal.item_id)!.quest_name }) : $t('questItems.one') }}</div>

    <ShopFaces v-if="!buying" v-model="who" :party="party" :purses="purses" :denoms="denoms" class="my-4" />

    <div class="deal__haggle">
      <button type="button" class="bare round" :aria-label="$t('shop.deal.less')" :disabled="each <= 0" @click="nudge(-1)"><v-icon size="24">mdi-minus</v-icon></button>
      <input v-if="typing" ref="field" v-model="typed" class="deal__type" inputmode="decimal" :aria-label="$t('shop.priceEach')" @keydown.enter.prevent="typedDone" @keydown.esc.stop.prevent="typing = false" @blur="typedDone" />
      <button v-else type="button" class="bare deal__price" :aria-label="$t('shop.deal.type')" @click="type">
        <span v-if="deal.price === null && !each" class="deal__open">{{ $t('shop.deal.noValue') }}</span>
        <ShopPrice v-else :cp="each" :was="deal.price" :denoms="denoms" />
        <v-tooltip activator="parent" location="top">{{ $t('shop.deal.type') }}</v-tooltip>
      </button>
      <button type="button" class="bare round" :aria-label="$t('shop.deal.more')" @click="nudge(1)"><v-icon size="24">mdi-plus</v-icon></button>
    </div>

    <div class="deal__small">
      <span class="deal__count">
        <button type="button" class="bare" :aria-label="$t('shop.deal.fewer')" :disabled="count <= 1" @click="count--"><v-icon size="17">mdi-minus</v-icon></button>
        <b>×{{ count }}</b>
        <button type="button" class="bare" :aria-label="$t('shop.deal.another')" :disabled="count >= deal.max" @click="count++"><v-icon size="17">mdi-plus</v-icon></button>
      </span>
      <button type="button" class="bare deal__keep" :class="{ 'deal__keep--on': keep }" role="switch" :aria-checked="keep" @click="keep = !keep">
        <v-icon size="18">{{ buying ? 'mdi-store' : 'mdi-bag-personal' }}</v-icon>{{ $t(buying ? 'shop.buyFrom.toShelf' : 'shop.deal.toBag') }}
        <v-icon size="17">{{ keep ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>
      </button>
    </div>

    <button type="button" class="bare deal__go" :disabled="!ready" @click="go">
      <template v-if="!person">{{ $t('shop.deal.pick') }}</template>
      <template v-else-if="short">{{ $t('shop.notEnough') }}</template>
      <template v-else>{{ $t(buying ? 'shop.deal.buy' : keep ? 'shop.deal.sell' : 'shop.deal.pay', { name: person.name }) }}<template v-if="count > 1"> · {{ formatCoins(total, denoms) }}</template></template>
    </button>
    <i18n-t v-if="person && purses[person.id]" keypath="shop.deal.purse" tag="div" class="deal__purse" scope="global">
      <template #now>{{ formatCoins(now, denoms) }}</template>
      <template #after><b :class="{ 'text-error': short }">{{ formatCoins(short ? now : buying ? now + total : now - total, denoms) }}</b></template>
    </i18n-t>
  </div>
</template>

<script setup lang="ts">
import { bestUnit, formatCoins, haggleStep, parseCoins, purseTotal, type Denomination, type Purse } from '~~/types/coins'

export interface DealTerms {
  name: string
  icon: string
  image: string | null
  item_id: number | null
  text?: string | null
  note?: string | null
  lock?: { text: string, met: boolean | null } | null
  /** What one costs here before haggling; null = nothing set */
  price: number | null
  /** As many as there are */
  max: number
  /** Into the bag (or onto the shelf) by itself */
  keep: boolean
}

/** Selling one thing to a champion, or buying one off them: who, for how much, done */
const props = defineProps<{ deal: DealTerms, party: { id: number, name: string, image: string | null }[], purses: Record<number, Purse>, denoms: Denomination[], buying?: boolean, busy?: boolean }>()
const who = defineModel<number | null>({ required: true })
const emit = defineEmits<{ close: [], go: [deal: { each: number, count: number, keep: boolean }] }>()
const open = useOpenEntry()
const quests = useQuestItemsStore()

const each = ref(props.deal.price ?? 0)
const count = ref(1)
const keep = ref(props.deal.keep)
const person = computed(() => props.party.find(p => p.id === who.value))
const total = computed(() => each.value * count.value)
const now = computed(() => (person.value ? purseTotal(props.purses[person.value.id] ?? {}, props.denoms) : 0))
const short = computed(() => !props.buying && !!person.value && !!props.purses[person.value.id] && total.value > now.value)
const ready = computed(() => !!person.value && !short.value && !props.busy && count.value <= props.deal.max)
const main = computed(() => props.denoms.find(d => d.isDefault) ?? props.denoms[0])

const step = computed(() => haggleStep(props.deal.price || (main.value?.rate ?? 100) * 10))
function nudge(way: 1 | -1) {
  each.value = Math.max(0, each.value + way * step.value)
}

const typing = ref(false)
const typed = ref('')
const field = ref<HTMLInputElement | null>(null)
async function type() {
  const p = bestUnit(each.value, props.denoms)
  typed.value = each.value ? `${p.amount} ${p.code.toLowerCase()}` : ''
  typing.value = true
  await nextTick()
  field.value?.focus()
  field.value?.select()
}
function typedDone() {
  if (!typing.value) return
  typing.value = false
  // A number alone counts in the coin the price was in
  const cp = parseCoins(typed.value, each.value ? bestUnit(each.value, props.denoms).code : main.value?.code ?? 'GP', props.denoms)
  if (cp !== null) each.value = cp
}
function go() {
  if (ready.value) emit('go', { each: each.value, count: count.value, keep: keep.value })
}
</script>

<style scoped>
.deal {
  padding: 18px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 18px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.5);
}
.deal__top {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.deal__art {
  flex: none;
  width: 72px;
  height: 72px;
}
.deal__what {
  flex: 1;
  min-width: 0;
  align-self: center;
}
.deal__name {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.25;
  text-align: left;
}
button.deal__name:hover {
  text-decoration: underline;
}
.deal__text {
  max-height: 88px;
  margin-top: 3px;
  overflow-y: auto;
  font-size: 13.5px;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), 0.78);
}
.deal__what small {
  display: block;
  font-size: 12.5px;
  opacity: 0.7;
}
.deal__x {
  margin: -6px -6px 0 0;
  padding: 6px;
  border-radius: 50%;
  opacity: 0.7;
}
.deal__x:hover {
  opacity: 1;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.deal__lock {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  font-size: 13.5px;
  color: rgb(var(--v-theme-error));
}
.deal__quest {
  font-weight: 600;
  color: inherit;
}
.deal__lock--met {
  color: rgb(var(--v-theme-success));
}
.deal__haggle {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: 16px;
}
.round {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.round:hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), 0.18);
}
.deal button:disabled {
  opacity: 0.4;
}
.deal__price {
  min-width: 130px;
  padding: 4px 8px;
  border-radius: 10px;
  font-size: 27px;
  cursor: text;
}
.deal__open {
  font-size: 18px;
  opacity: 0.75;
}
.deal__price:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.deal__type {
  width: 150px;
  padding: 4px 8px;
  border: 2px solid rgb(var(--v-theme-primary));
  border-radius: 10px;
  outline: none;
  font-size: 24px;
  font-weight: 700;
  text-align: center;
  color: inherit;
}
.deal__small {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 18px;
  margin-top: 12px;
  font-size: 13.5px;
}
.deal__count {
  display: flex;
  align-items: center;
  gap: 4px;
}
.deal__count button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
}
.deal__count button:hover:not(:disabled) {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.deal__keep {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 6px;
  border-radius: 8px;
  opacity: 0.65;
}
.deal__keep:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.deal__keep--on {
  opacity: 1;
}
.deal__keep--on .v-icon:last-child {
  color: rgb(var(--v-theme-success));
}
.deal__go {
  width: 100%;
  min-height: 46px;
  margin-top: 14px;
  padding: 8px 12px;
  border-radius: 12px;
  font-size: 16px;
  font-weight: 700;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.deal__go:hover:not(:disabled) {
  filter: brightness(1.08);
}
.deal__purse {
  margin-top: 9px;
  font-size: 13.5px;
  text-align: center;
  color: rgba(var(--v-theme-on-surface), 0.75);
}
</style>
