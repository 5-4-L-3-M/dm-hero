<template>
  <div class="shop">
    <header class="shop__head">
      <button v-if="keeper" type="button" class="bare shop__keeper" :aria-label="keeper.name" @click="openEntry('NPC', keeper.id, keeper.name, $event.currentTarget as HTMLElement)" @pointerenter="hover.over('npc', keeper.id, $event.currentTarget as HTMLElement)" @pointerleave="hover.out()">
        <img v-if="keeper.image" :src="`/uploads/${keeper.image}`" alt="" /><template v-else>{{ keeper.name[0] }}</template>
      </button>
      <span v-else class="shop__keeper shop__keeper--none"><v-icon size="26">mdi-store</v-icon></span>
      <div class="shop__title">
        <h3 :class="{ shop__place: keeper }">{{ name || $t('shop.title') }}</h3>
        <span v-if="keeper" class="shop__who">{{ keeper.name }}</span>
        <span v-if="priceAdjust.pct" class="shop__mood" :class="priceAdjust.pct < 0 ? 'text-success' : 'text-warning'" tabindex="0">
          <v-icon size="16">{{ priceAdjust.pct < 0 ? 'mdi-tag-heart' : 'mdi-tag-arrow-up' }}</v-icon>{{ $t(priceAdjust.pct < 0 ? 'shop.deal.cheaper' : 'shop.deal.dearer', { pct: Math.abs(priceAdjust.pct) }) }}
          <v-tooltip activator="parent" location="bottom" max-width="300">{{ $t(priceAdjust.pct < 0 ? 'reputation.price.cheaper' : 'reputation.price.dearer', { pct: Math.abs(priceAdjust.pct), from: priceAdjust.from, tier: $t(`reputation.tiers.${priceAdjust.tier}`) }) }}</v-tooltip>
        </span>
      </div>
      <div class="shop__tools">
        <button v-for="b in tools" :key="b.key" type="button" class="bare tool tool--wide" :class="{ 'tool--on': b.on }" :aria-label="b.label" :aria-pressed="b.on" @click="b.go">
          <v-icon size="22">{{ b.icon }}</v-icon>
          <span v-if="b.count" class="tool__count">{{ b.count }}</span>
          <v-tooltip activator="parent" location="bottom" max-width="260">{{ b.label }}</v-tooltip>
        </button>
        <v-menu location="bottom end">
          <template #activator="{ props: menu }">
            <button v-bind="menu" type="button" class="bare tool tool--narrow" :class="{ 'tool--on': tools.some(b => b.on) }" :aria-label="$t('common.moreActions')"><v-icon size="22">mdi-dots-horizontal</v-icon></button>
          </template>
          <v-list density="compact">
            <v-list-item v-for="b in tools" :key="b.key" :prepend-icon="b.icon" :title="b.short" :active="b.on" @click="b.go" />
          </v-list>
        </v-menu>
        <button type="button" class="bare tool tool--add" :aria-label="$t('shop.addItem')" @click="openForm(null)">
          <v-icon size="24">mdi-plus</v-icon>
          <v-tooltip activator="parent" location="bottom">{{ $t('shop.addItem') }}</v-tooltip>
        </button>
      </div>
    </header>

    <v-progress-linear v-if="loading && !items.length" indeterminate class="mb-2" />

    <!-- The party sells its loot here -->
    <template v-if="mode === 'buy'">
      <div class="shop__line"><v-icon size="18">mdi-hand-coin</v-icon>{{ $t('shop.buyFrom.who') }}</div>
      <ShopFaces v-model="who" :party="party" :purses="purses" :denoms="denominations" class="shop__faces" />
      <div v-if="who && !offers.length" class="shop__none">{{ $t('shop.buyFrom.nothing') }}</div>
      <div v-else-if="who" class="shop__grid">
        <ShopCard
          v-for="o in offers"
          :key="o.relation_id"
          :name="o.name"
          :icon="o.icon_shown"
          :image="o.image"
          :price="o.offer_cp"
          :note="o.offer_cp === null ? $t('shop.deal.noValue') : null"
          :denoms="denominations"
          :label="o.name"
          :hint="o.value_cp === null ? $t('shop.buyFrom.noValue') : $t('shop.buyFrom.offer', { offer: formatCoins(o.offer_cp ?? 0, denominations), value: formatCoins(o.value_cp, denominations) })"
          :on="offer?.relation_id === o.relation_id"
          @pick="pickOffer(o, $event)"
        >
          <SharedQuestMark :item-id="o.item_id" />
          <span v-if="o.quantity > 1 || o.equipped" class="mark"><v-icon v-if="o.equipped" size="14" :aria-label="$t('shop.buyFrom.equipped')">mdi-shield-sword</v-icon><template v-if="o.quantity > 1">×{{ o.quantity }}</template></span>
        </ShopCard>
      </div>
    </template>

    <template v-else>
      <SharedListBar v-if="mode !== 'edit'" :list="wares" />
      <section v-for="part in parts" :key="part.key" :class="{ shop__under: part.secret }">
        <div v-if="part.title" class="shop__line"><v-icon size="18">{{ part.icon }}</v-icon>{{ part.title }}</div>
        <div v-if="part.secret && !part.items.length" class="shop__none">{{ $t('shop.blackMarket.empty') }}</div>
        <draggable :model-value="part.items" item-key="id" :disabled="mode !== 'edit'" :animation="160" :group="`shop-${locationId}`" :sort="true" ghost-class="ware-ghost" :class="part.rows ? 'shop__rows' : 'shop__grid'" @update:model-value="reorder(part.key, $event)">
          <template #item="{ element: row }: { element: ShopItem }">
            <ShopCard
              :name="row.name"
              :icon="row.icon_shown"
              :image="row.icon ? null : row.item_image"
              :price="row.price_cp === null ? null : adjusted(row.price_cp)"
              :was="priceAdjust.pct ? row.price_cp : null"
              :note="row.price_note"
              :denoms="denominations"
              :label="`${row.name}, ${priceLabel(row)}`"
              :row="part.rows"
              :on="mode === 'sell' && selling?.id === row.id"
              :left="row.stock === null ? null : row.stock ? $t('shop.deal.left', { n: row.stock }) : $t('shop.deal.soldOut')"
              :sold-out="row.stock === 0"
              :editing="mode === 'edit'"
              @pick="pick(row, $event)"
            >
              <template v-if="row.requirement || row.req_subject_id || RARE[row.category ?? 'gear'] || quests.of(row.item_id)" #default>
                <SharedQuestMark :item-id="row.item_id" />
                <span v-if="row.requirement || row.req_subject_id" class="mark" :class="row.req_met === null ? '' : row.req_met ? 'text-success' : 'text-error'"><v-icon size="15">{{ row.req_met ? 'mdi-lock-open-variant' : 'mdi-lock' }}</v-icon></span>
                <span v-if="RARE[row.category ?? 'gear']" class="mark mark--rare" :style="{ color: tone(RARE[row.category!]!) }"><v-icon size="15">mdi-creation</v-icon></span>
              </template>
              <template v-if="hasHint(row)" #hint>
                <div v-if="row.category && row.category !== 'gear'"><b>{{ $t(`shop.categories.${row.category}`) }}</b></div>
                <div v-if="row.description" class="shop__hint">{{ row.description }}</div>
                <div v-if="lockText(row)">{{ lockText(row) }}</div>
                <div v-if="row.weight">{{ formatWeight(row.weight) }}</div>
              </template>
            </ShopCard>
          </template>
        </draggable>
      </section>

      <div v-if="!items.length && !loading" class="shop__none shop__none--big">
        <v-icon size="44">mdi-store-outline</v-icon>
        <b>{{ $t('shop.empty') }}</b>
        {{ $t('shop.emptyHint') }}
      </div>
    </template>

    <!-- Who, for how much, done -->
    <v-menu v-model="dealOpen" :target="target" :close-on-content-click="false" location="end" offset="10" width="360" max-width="94vw">
      <ShopDeal v-if="deal" :key="dealKey" v-model="who" :deal="deal" :party="party" :purses="purses" :denoms="denominations" :buying="mode === 'buy'" :busy="saving" @close="dealOpen = false" @go="mode === 'buy' ? confirmBuy($event) : confirmSell($event)" />
    </v-menu>

    <ShopItemForm v-model="formOpen" :location-id="locationId" :row="formRow" :secret="showSecret" :denominations="denominations" :currencies="currencies" @saved="load" />

    <v-snackbar v-model="doneOpen" :timeout="9000" location="bottom">
      {{ doneText }}
      <template #actions><v-btn color="primary" variant="text" @click="takeBack">{{ $t('story.run.undo') }}</v-btn></template>
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import type { DealTerms } from '~/components/shop/Deal.vue'
import { formatCoins, type Denomination, type Purse } from '~~/types/coins'
import type { PeopleAt } from '~~/types/entity-peek'
import { firstName } from '~~/types/names'
import type { SellOffer, ShopItem, ShopSaleResult } from '~~/types/shop'

/** A shop: its things as cards. Tap one, tap a face, sold. */
const props = defineProps<{ locationId: number, name?: string }>()

const { t } = useI18n()
const campaignStore = useCampaignStore()
const snackbarStore = useSnackbarStore()
const partyStore = usePartyStore()
const hover = useHoverCardStore()
const quests = useQuestItemsStore()
const openEntry = useOpenEntry()
const tone = useThemeTone()
const { version } = useLiveRefresh()
const { formatWeight } = useUnits()

/** Magic things get a sparkle in the color of how rare they are */
const RARE: Record<string, string> = { common: '#a9b7c9', uncommon: '#5fb878', rare: '#5b9be6', very_rare: '#a873e0', legendary: '#e8933f' }

const items = ref<ShopItem[]>([])
const currencies = ref<{ id: number, code: string, exchange_rate: number, is_default: number }[]>([])
const people = ref<PeopleAt>({ here: [], tied: [] })
const loading = ref(false)
const saving = ref(false)
const denominations = computed<Denomination[]>(() =>
  currencies.value
    .map(c => ({ code: c.code, rate: c.exchange_rate, isDefault: c.is_default === 1 }))
    .sort((a, b) => b.rate - a.rate),
)

// Whoever runs it: its owner, wherever they are now, else the first with a position there. A market of many stalls has nobody on top
const keeper = computed(() => {
  const { here, tied } = people.value
  const owner = [...here, ...tied].find(p => p.status !== 'dead' && p.roles.some(r => /\b(owner|proprietor|inhaber|besitzer)/i.test(r)))
  const working = here.filter(p => p.roles.length)
  return owner ?? (working.length > 3 ? undefined : working[0]) ?? (here.length === 1 ? here[0] : undefined)
})
const party = computed(() => partyStore.party.map(p => ({ id: p.id, name: firstName(p.name), image: p.image_url })))

async function load() {
  const campaignId = campaignStore.activeCampaignIdNumber
  const id = props.locationId
  loading.value = true
  try {
    const [shop, coins, who, price] = await Promise.all([
      $fetch<ShopItem[]>(`/api/locations/${id}/shop`),
      campaignId ? $fetch<typeof currencies.value>('/api/currencies', { query: { campaignId } }) : Promise.resolve([]),
      $fetch<PeopleAt>(`/api/links/people/${id}` as string).catch(() => ({ here: [], tied: [] })),
      campaignId ? $fetch<typeof priceAdjust.value>('/api/reputation/price', { query: { campaignId, locationId: id } }).catch(() => NO_ADJUST) : Promise.resolve(NO_ADJUST),
    ])
    if (id !== props.locationId) return
    items.value = shop
    currencies.value = coins
    people.value = who
    priceAdjust.value = price
  }
  catch (error) {
    console.error('Failed to load shop:', error)
  }
  finally {
    loading.value = false
  }
}

// ---- What the page shows ----
const mode = ref<'sell' | 'edit' | 'buy'>('sell')
// Black market toggle: shows what's under the counter; new items added meanwhile go there too
const showSecret = ref(false)
const secretCount = computed(() => items.value.filter(i => i.secret).length)
function toggle(to: 'edit' | 'buy') {
  dealOpen.value = false
  mode.value = mode.value === to ? 'sell' : to
  if (mode.value === 'buy') {
    loadPurses()
    loadOffers()
  }
}
const tools = computed(() => [
  { key: 'secret', icon: 'mdi-incognito', on: showSecret.value, count: secretCount.value, short: t('shop.blackMarket.title'), label: t('shop.blackMarket.toggleHint'), go: () => (showSecret.value = !showSecret.value) },
  { key: 'buy', icon: 'mdi-hand-coin', on: mode.value === 'buy', count: 0, short: t('shop.buyFrom.button'), label: t('shop.buyFrom.button'), go: () => toggle('buy') },
  { key: 'edit', icon: 'mdi-pencil', on: mode.value === 'edit', count: 0, short: t('shop.deal.editMode'), label: t('shop.deal.editHint'), go: () => toggle('edit') },
])
const wares = useGrowingList({
  key: 'shop',
  own: true,
  long: 13,
  items: () => items.value,
  name: i => i.name,
  words: i => i.description ?? '',
  kinds: i => (i.is_service
    ? [{ key: 'service', label: t('shop.service.title'), icon: 'mdi-hand-heart', color: '#4f8fe0' }]
    : [{ key: i.category ?? 'gear', label: t(`shop.categories.${i.category ?? 'gear'}`), icon: i.category && i.category !== 'gear' ? 'mdi-creation' : 'mdi-package-variant-closed', color: RARE[i.category ?? ''] ?? '#8a94a0' }]),
  orders: { cheap: (a, b) => (a.price_cp ?? Infinity) - (b.price_cp ?? Infinity) || 0, dear: (a, b) => (b.price_cp ?? -1) - (a.price_cp ?? -1) },
})
const parts = computed(() => {
  // While it's being rearranged, everything is there in its own order
  const list = mode.value === 'edit' ? items.value : wares.shown
  const rows = mode.value !== 'edit' && wares.long && wares.view === 'list'
  const open = list.filter(i => !i.secret)
  const under = list.filter(i => i.secret)
  const goods = open.filter(i => !i.is_service)
  const services = open.filter(i => i.is_service)
  return [
    { key: 'goods', items: goods, rows, secret: false, title: '', icon: '' },
    { key: 'services', items: services, rows: true, secret: false, title: goods.length ? t('shop.service.title') : '', icon: 'mdi-hand-heart' },
    { key: 'secret', items: under, rows, secret: true, title: t('shop.blackMarket.title'), icon: 'mdi-incognito' },
  ].filter(p => (p.secret ? showSecret.value : p.items.length || mode.value === 'edit'))
})

/** Dragged: into another order, or from the cards to the services and under the counter */
async function reorder(key: string, list: ShopItem[]) {
  const moved = list.filter(i => (key === 'secret' ? !i.secret : i.secret || i.is_service !== (key === 'services')))
  for (const i of moved) {
    const change = key === 'secret' ? { secret: true } : { secret: false, service: key === 'services' }
    Object.assign(i, change, key === 'secret' ? {} : { is_service: key === 'services' })
    await $fetch(`/api/shop-items/${i.id}`, { method: 'PATCH', body: change }).catch(() => snackbarStore.error(t('shop.saveError')))
  }
  const rest = items.value.filter(i => !list.some(x => x.id === i.id))
  items.value = key === 'goods' ? [...list, ...rest] : key === 'secret' ? [...rest, ...list] : [...rest.filter(i => !i.secret), ...list, ...rest.filter(i => i.secret)]
  await $fetch('/api/shop/order' as string, { method: 'POST', body: { locationId: props.locationId, ids: items.value.map(i => i.id) } }).catch(() => snackbarStore.error(t('shop.saveError')))
}

// Prices follow how this place (or its city) feels about the party
const NO_ADJUST = { pct: 0, tier: null as string | null, from: null as string | null }
const priceAdjust = ref(NO_ADJUST)
const adjusted = (cp: number) => Math.max(0, Math.round(cp * (1 + priceAdjust.value.pct / 100)))

function priceLabel(row: ShopItem): string {
  const price = row.price_cp === null ? '' : row.price_cp === 0 ? t('shop.free') : formatCoins(adjusted(row.price_cp), denominations.value)
  return [price, row.price_note].filter(Boolean).join(' ')
}
function lockText(row: ShopItem): string {
  const rep = row.req_subject_id && row.req_tier ? `${row.req_subject_name}: ${t(`reputation.tiers.${row.req_tier}`)}` : ''
  return [row.requirement, rep].filter(Boolean).join(' · ')
}
const hasHint = (row: ShopItem) => !!(row.description || row.weight || lockText(row) || (row.category && row.category !== 'gear'))

// ---- Add / edit ----
const formOpen = ref(false)
const formRow = ref<ShopItem | null>(null)
function openForm(row: ShopItem | null) {
  dealOpen.value = false
  formRow.value = row
  formOpen.value = true
}

// ---- One thing changes hands ----
const who = ref<number | null>(null)
const purses = ref<Record<number, Purse>>({})
const dealOpen = ref(false)
const dealKey = ref(0)
const target = ref<HTMLElement>()
const deal = ref<DealTerms | null>(null)
const selling = ref<ShopItem | null>(null)
const offers = ref<SellOffer[]>([])
const offer = ref<SellOffer | null>(null)
watch(dealOpen, (on) => {
  if (!on) selling.value = offer.value = null
})

async function loadPurses() {
  const all = await Promise.all(party.value.map(p => $fetch<{ coins: Purse }>(`/api/players/${p.id}/coins`).then(r => [p.id, r.coins] as const).catch(() => null)))
  purses.value = Object.fromEntries(all.filter(x => x !== null))
}
function show(d: DealTerms, el: HTMLElement) {
  deal.value = d
  target.value = el
  dealKey.value++
  dealOpen.value = true
  loadPurses()
}
async function pick(row: ShopItem, el: HTMLElement) {
  if (mode.value === 'edit') return openForm(row)
  if (row.stock === 0) return
  const lock = lockText(row)
  show({
    name: row.name,
    icon: row.icon_shown,
    image: row.icon ? null : row.item_image,
    item_id: row.item_id,
    text: row.description,
    note: row.price_note,
    lock: lock ? { text: lock, met: row.req_met } : null,
    price: row.price_cp === null ? null : adjusted(row.price_cp),
    max: row.stock ?? 99,
    keep: !row.is_service,
  }, el)
  await nextTick()
  selling.value = row
}
async function pickOffer(o: SellOffer, el: HTMLElement) {
  show({ name: o.name, icon: o.icon_shown, image: o.image, item_id: o.item_id, price: o.offer_cp, max: o.quantity, keep: true }, el)
  await nextTick()
  offer.value = o
}

/** Said at the bottom for a while, with a way back */
const doneOpen = ref(false)
const doneText = ref('')
let undo: (() => Promise<unknown>) | null = null
function done(text: string, back: () => Promise<unknown>) {
  dealOpen.value = false
  doneText.value = text
  undo = back
  doneOpen.value = true
}
async function takeBack() {
  const back = undo
  undo = null
  doneOpen.value = false
  if (!back) return
  try {
    await back()
  }
  catch {
    snackbarStore.error(t('shop.saveError'))
  }
  await Promise.all([load(), loadPurses(), loadOffers()])
}
/** Coins as they were, unless the purse has changed since: then only the amount goes back */
async function restorePurse(id: number, before: Purse, after: Purse) {
  const { coins } = await $fetch<{ coins: Purse }>(`/api/players/${id}/coins`)
  const back = Object.fromEntries(Object.keys(coins).map(c => [c, Math.max(0, (coins[c] ?? 0) + (before[c] ?? 0) - (after[c] ?? 0))]))
  await $fetch(`/api/players/${id}/coins`, { method: 'PUT', body: { coins: back } })
}

async function confirmSell({ each, count, keep }: { each: number, count: number, keep: boolean }) {
  const row = selling.value
  const id = who.value
  if (!row || !id || saving.value) return
  const locationId = props.locationId
  const before = purses.value[id]
  saving.value = true
  try {
    const r = await $fetch<ShopSaleResult>(`/api/shop-items/${row.id}/sell`, { method: 'POST', body: { playerId: id, quantity: count, priceEachCp: each, toBag: keep } })
    const name = party.value.find(p => p.id === id)?.name ?? ''
    done(t(r.paid_cp ? (keep ? 'shop.deal.sold' : 'shop.deal.paid') : 'shop.deal.given', { name, item: count > 1 ? `${row.name} ×${count}` : row.name, paid: formatCoins(r.paid_cp, denominations.value) }), async () => {
      if (r.item_id) {
        const { offers: bag } = await $fetch<{ offers: SellOffer[] }>('/api/shop/offers', { query: { locationId, playerId: id } })
        const mine = bag.find(o => o.item_id === r.item_id)
        if (mine) await $fetch('/api/shop/buy', { method: 'POST', body: { locationId, playerId: id, relationId: mine.relation_id, quantity: count, priceEachCp: 0, addToStock: false } })
      }
      if (row.stock !== null) await $fetch(`/api/shop-items/${row.id}`, { method: 'PATCH', body: { stock: (items.value.find(i => i.id === row.id)?.stock ?? 0) + count } })
      if (before) await restorePurse(id, before, r.purse)
    })
    await load()
  }
  catch (error) {
    fail(error)
  }
  finally {
    saving.value = false
  }
}
function fail(error: unknown) {
  const message = (error as { data?: { message?: string } })?.data?.message
  snackbarStore.error(message === 'Not enough coin' ? t('shop.notEnough') : message ?? t('shop.saveError'))
}

// ---- Buy from a character (they sell their loot here) ----
async function loadOffers() {
  const id = who.value
  if (!id || mode.value !== 'buy') {
    offers.value = []
    return
  }
  const r = await $fetch<{ offers: SellOffer[] }>('/api/shop/offers', { query: { locationId: props.locationId, playerId: id } }).catch(() => ({ offers: [] }))
  if (who.value === id) offers.value = r.offers
}
watch(who, loadOffers)
async function confirmBuy({ each, count, keep }: { each: number, count: number, keep: boolean }) {
  const o = offer.value
  const id = who.value
  if (!o || !id || saving.value) return
  saving.value = true
  try {
    const r = await $fetch<{ paid_cp: number }>('/api/shop/buy', { method: 'POST', body: { locationId: props.locationId, playerId: id, relationId: o.relation_id, quantity: count, priceEachCp: each, addToStock: keep } })
    dealOpen.value = false
    snackbarStore.success(t('shop.buyFrom.done', { name: party.value.find(p => p.id === id)?.name ?? '', paid: formatCoins(r.paid_cp, denominations.value) }))
    await Promise.all([loadOffers(), loadPurses(), load()])
  }
  catch (error) {
    fail(error)
  }
  finally {
    saving.value = false
  }
}

watch(() => props.locationId, () => {
  items.value = []
  mode.value = 'sell'
  wares.clear()
  showSecret.value = dealOpen.value = false
  load()
}, { immediate: true })
watch(version, load)
</script>

<style scoped>
.shop {
  padding: 8px;
  container-type: inline-size;
}
.shop__head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 16px;
}
.shop__keeper {
  display: grid;
  flex: none;
  place-items: center;
  width: 56px;
  height: 56px;
  overflow: hidden;
  border: 3px solid rgb(var(--v-theme-success));
  border-radius: 50%;
  font-size: 22px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.shop__keeper img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.shop__keeper--none {
  border-color: rgba(var(--v-theme-on-surface), 0.2);
}
.shop__title {
  flex: 1;
  min-width: 0;
  line-height: 1.25;
}
.shop__title h3 {
  font-size: 22px;
  line-height: 1.2;
}
.shop__who {
  font-size: 14px;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.shop__mood {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13.5px;
  font-weight: 600;
}
.shop__who + .shop__mood {
  margin-left: 10px;
}
.shop__tools {
  display: flex;
  flex: none;
  gap: 4px;
}
.tool {
  position: relative;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 11px;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.tool:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.tool--on {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.18);
}
.tool--narrow {
  display: none;
}
.tool--add {
  margin-left: 4px;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.tool--add:hover {
  background: rgb(var(--v-theme-primary));
  filter: brightness(1.08);
}
.tool__count {
  position: absolute;
  top: 1px;
  right: 1px;
  min-width: 16px;
  padding: 0 4px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 700;
  line-height: 16px;
  text-align: center;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.shop__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
  align-items: start;
  min-height: 24px;
}
.shop__rows {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr));
  gap: 10px;
  align-items: start;
  min-height: 24px;
}
.shop__line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 20px 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.72);
}
.shop__faces {
  max-width: 520px;
  margin-bottom: 18px;
}
.shop__under {
  margin-top: 20px;
  padding: 0 14px 14px;
  border-radius: 14px;
  background: rgba(0, 0, 0, 0.26);
}
.v-theme--light .shop__under {
  background: rgba(0, 0, 0, 0.07);
}
.shop__under .shop__line {
  margin-top: 0;
  padding-top: 13px;
}
.shop__none {
  font-size: 14px;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.shop__none--big {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 32px 8px;
  text-align: center;
}
.shop__hint {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
}
.mark {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  background: rgba(var(--v-theme-background), 0.88);
}
.mark--rare {
  margin-left: auto;
}
.ware-ghost {
  opacity: 0.35;
}
@container (max-width: 520px) {
  .tool--wide {
    display: none;
  }
  .tool--narrow {
    display: grid;
  }
  .shop__title h3 {
    font-size: 18px;
  }
  .shop__keeper {
    width: 48px;
    height: 48px;
  }
  .shop__grid {
    grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
    gap: 10px;
  }
}
</style>
