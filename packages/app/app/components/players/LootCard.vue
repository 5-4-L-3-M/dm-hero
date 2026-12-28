<template>
  <div class="loot">
    <div class="loot__top">
      <v-icon size="22">mdi-sack</v-icon><strong>{{ title || $t('loot.title') }}</strong>
      <button type="button" class="bare loot__x" :aria-label="$t('common.close')" @click="emit('close')"><v-icon size="20">mdi-close</v-icon></button>
    </div>
    <v-progress-linear v-if="loading" indeterminate />
    <div v-if="copy && things.length" class="loot__say"><v-icon size="17">mdi-account-multiple</v-icon>{{ $t('loot.copies') }}</div>

    <!-- Everything is lit to begin with. Tap one: only that one; tap more to add them -->
    <div v-if="things.length || hasCoins" class="loot__things">
      <button v-for="i in things" :key="i.item_id" type="button" class="bare lt" :class="{ 'lt--on': lit(i.item_id) }" :aria-pressed="lit(i.item_id)" :style="{ '--kind': tone(lookOf(i).color) }" @click="tap(i.item_id)">
        <span class="lt__pic"><img v-if="i.image_url" :src="`/uploads/${i.image_url}`" alt="" /><v-icon v-else size="21">{{ lookOf(i).icon }}</v-icon></span>
        <span class="lt__name">{{ i.name }}</span>
        <b v-if="i.quantity > 1">×{{ i.quantity }}</b>
        <SharedQuestMark :item-id="i.item_id" />
      </button>
      <button v-if="hasCoins" type="button" class="bare lt" :class="{ 'lt--on': lit(COINS_ID) }" :aria-pressed="lit(COINS_ID)" :style="{ '--kind': '#c9a45a' }" @click="tap(COINS_ID)">
        <span class="lt__pic"><v-icon size="21">mdi-circle-multiple</v-icon></span><span class="lt__name">{{ coinWords }}</span>
      </button>
    </div>
    <p v-else-if="!loading" class="loot__none">{{ $t('loot.empty') }}</p>

    <div class="loot__more">
      <v-autocomplete v-model:search="search" :model-value="null" :items="choices" item-title="name" item-value="id" :placeholder="$t('loot.found')" prepend-inner-icon="mdi-plus" density="compact" variant="outlined" hide-details auto-select-first class="loot__find" @update:model-value="add">
        <template #no-data><SharedCreateFromSearch :search="search" type="Item" @created="created" /></template>
      </v-autocomplete>
      <label v-for="d in denoms" :key="d.code" class="coin" :style="{ '--coin': COINS[d.code.toLowerCase()] ?? '#c9a45a' }">
        <input class="bare" inputmode="numeric" autocomplete="off" :value="coins[d.code] || ''" placeholder="0" :aria-label="d.code" @change="setCoins(d.code, $event.target as HTMLInputElement)" @focus="($event.target as HTMLInputElement).select()" @keydown.enter="($event.target as HTMLInputElement).blur()" /><span>{{ d.code.toLowerCase() }}</span>
      </label>
      <button v-if="hasCoins && party.party.length > 1" type="button" class="bare split" :disabled="busy" @click="share"><v-icon size="18">mdi-call-split</v-icon>{{ $t('loot.split') }}</button>
    </div>

    <template v-if="things.length || hasCoins">
      <div class="loot__say">{{ $t('loot.pick') }}</div>
      <div class="loot__who">
        <button v-for="p in party.party" :key="p.id" type="button" class="bare face" :disabled="busy" @click="give(p.id)">
          <v-avatar size="46" :color="p.image_url ? undefined : 'surface-variant'"><v-img v-if="p.image_url" :src="`/uploads/${p.image_url}`" cover /><strong v-else>{{ p.name[0] }}</strong></v-avatar>{{ firstName(p.name) }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { COINS } from '~/utils/gameTerms'
import { DEFAULT_DENOMINATIONS, type Denomination, type Purse } from '~~/types/coins'
import type { InventoryEntry, PlayerInventory } from '~~/types/inventory'
import { ITEM_KIND_LOOKS, itemKind } from '~~/types/item-kinds'
import { backwards, splitCoins, type LootMove } from '~~/types/loot'
import { firstName } from '~~/types/names'

/** Taking what someone has on them: tap a face and it's theirs. Anything the party just found can be added on the spot. */
const props = defineProps<{ /** Whose it is; null = a monster without an entry of its own */ from: number | null, title?: string, /** Several share this entry: the others keep theirs */ copy?: boolean }>()
const emit = defineEmits<{ close: [], changed: [] }>()

interface Thing { item_id: number, name: string, image_url: string | null, item_type: string | null, quantity: number, /** How many of these were on them */ theirs: number }
const COINS_ID = 0
const party = usePartyStore()
const campaign = useCampaignStore()
const entities = useEntitiesStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()

const things = ref<Thing[]>([])
const purse = ref<Purse>({})
const coins = ref<Purse>({})
const denoms = ref<Denomination[]>(DEFAULT_DENOMINATIONS)
const picked = ref<number[]>([])
const search = ref('')
const loading = ref(false)
const busy = ref(false)

const lookOf = (i: Thing) => ITEM_KIND_LOOKS[itemKind(i.item_type, i.name)]
const lit = (id: number) => !picked.value.length || picked.value.includes(id)
function tap(id: number) {
  picked.value = picked.value.includes(id) ? picked.value.filter(x => x !== id) : [...picked.value, id]
}
const hasCoins = computed(() => Object.values(coins.value).some(n => n > 0))
const coinWords = computed(() => denoms.value.filter(d => coins.value[d.code]).map(d => `${coins.value[d.code]!.toLocaleString()} ${d.code.toLowerCase()}`).join(' '))
const choices = computed(() => (entities.items ?? []).filter(i => !i.archived_at && !things.value.some(x => x.item_id === i.id)).map(i => ({ id: i.id, name: i.name })).sort((a, b) => a.name.localeCompare(b.name)))

async function load() {
  picked.value = []
  things.value = []
  purse.value = coins.value = {}
  // A monster has no bag, but the coins of this world are still the same ones
  const purseOf = props.from ?? party.party[0]?.id
  loading.value = true
  const [bag, money] = await Promise.all([
    props.from ? $fetch<PlayerInventory>(`/api/players/${props.from}/inventory`).catch(() => null) : null,
    purseOf ? $fetch<{ coins: Purse, denominations: Denomination[] }>(`/api/players/${purseOf}/coins`).catch(() => null) : null,
  ])
  loading.value = false
  things.value = (bag?.items ?? []).filter((i: InventoryEntry) => !i.missing).map(({ item_id, name, image_url, item_type, quantity }) => ({ item_id, name, image_url, item_type, quantity, theirs: quantity }))
  if (money) denoms.value = money.denominations
  if (money && props.from) {
    purse.value = { ...money.coins }
    coins.value = { ...money.coins }
  }
}
watch(() => props.from, load, { immediate: true })
onMounted(() => {
  const id = campaign.activeCampaignIdNumber
  party.load(id)
  if (id && !entities.items?.length) entities.fetchItems(id)
})

function add(id: number | null, made?: { name: string }) {
  if (!id) return
  const item = entities.items?.find(i => i.id === id)
  things.value.push({ item_id: id, name: item?.name ?? made?.name ?? '', image_url: item?.image_url ?? null, item_type: item?.metadata?.type ?? null, quantity: 1, theirs: 0 })
  search.value = ''
}
const created = (e: { id: number, name: string }) => add(e.id, e)
function setCoins(code: string, box: HTMLInputElement) {
  const n = Math.max(0, Math.floor(Number(box.value) || 0))
  coins.value = { ...coins.value, [code]: n }
  box.value = n ? String(n) : ''
}

/** What was on them comes from them; what the party found on top comes from nowhere */
function movesTo(to: number, items: Thing[], money: Purse, left: Purse): LootMove[] {
  const theirs: Purse = {}
  const found: Purse = {}
  for (const [code, n] of Object.entries(money)) {
    theirs[code] = Math.min(n, left[code] ?? 0)
    found[code] = n - theirs[code]
    left[code] = (left[code] ?? 0) - theirs[code]
  }
  const list: LootMove[] = []
  if (props.from) list.push({ from: props.from, to, copy: props.copy || undefined, items: items.filter(i => i.theirs).map(i => ({ item_id: i.item_id, quantity: i.theirs })), coins: theirs })
  list.push({ from: null, to, items: items.filter(i => i.quantity > i.theirs).map(i => ({ item_id: i.item_id, quantity: i.quantity - i.theirs })), coins: found })
  return list.filter(m => m.items?.length || Object.values(m.coins ?? {}).some(n => n > 0))
}

async function run(moves: LootMove[], said: string) {
  if (!moves.length || busy.value) return false
  busy.value = true
  try {
    const { moves: done } = await $fetch<{ moves: LootMove[] }>('/api/loot' as string, { method: 'POST', body: { moves } })
    snackbar.success(said, { timeout: 9000, action: { label: t('story.run.undo'), go: () => putBack(done) } })
    after()
    return true
  }
  catch {
    snackbar.error(t('inventory.saveError'))
    return false
  }
  finally {
    busy.value = false
  }
}
/** The things and coins on screen, minus what's gone */
function after() {
  emit('changed')
  party.load(campaign.activeCampaignIdNumber)
  useQuestItemsStore().load(campaign.activeCampaignIdNumber, true)
}
async function putBack(done: LootMove[]) {
  try {
    await $fetch('/api/loot' as string, { method: 'POST', body: { moves: backwards(done) } })
    snackbar.info(t('loot.undone'))
    await load()
    after()
  }
  catch {
    snackbar.error(t('inventory.saveError'))
  }
}

function takeCoins(money: Purse) {
  if (!props.copy) for (const [code, n] of Object.entries(money)) purse.value[code] = Math.max(0, (purse.value[code] ?? 0) - n)
  coins.value = {}
}
async function give(to: number) {
  const items = things.value.filter(i => lit(i.item_id))
  const money = lit(COINS_ID) ? { ...coins.value } : {}
  const name = firstName(party.byId(to)?.name ?? '')
  if (!await run(movesTo(to, items, money, { ...purse.value }), t('loot.done', { name }))) return
  things.value = things.value.filter(i => !items.includes(i))
  if (lit(COINS_ID)) takeCoins(money)
  picked.value = []
}
async function share() {
  const money = { ...coins.value }
  const left = { ...purse.value }
  const shares = splitCoins(money, party.party.length)
  if (!await run(party.party.flatMap((p, i) => movesTo(p.id, [], shares[i]!, left)), t('loot.doneSplit'))) return
  takeCoins(money)
  picked.value = picked.value.filter(id => id !== COINS_ID)
}
</script>

<style scoped>
.loot {
  display: grid;
  gap: 12px;
  padding: 14px;
}
.loot__top {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 16px;
}
.loot__x {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin-left: auto;
  cursor: pointer;
  border-radius: 50%;
}
.loot__x:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.loot__things {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 6px;
  max-height: 36vh;
  overflow-y: auto;
}
.lt {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  min-height: 48px;
  padding: 5px 10px 5px 5px;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.2;
  text-align: left;
  cursor: pointer;
  border-radius: 10px;
  background: rgba(var(--v-theme-on-surface), 0.05);
  opacity: 0.6;
}
.lt--on {
  background: color-mix(in srgb, var(--kind) 20%, transparent);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--kind) 65%, transparent);
  opacity: 1;
}
.lt:hover {
  opacity: 1;
}
.lt__pic {
  display: grid;
  flex: 0 0 38px;
  place-items: center;
  height: 38px;
  overflow: hidden;
  color: var(--kind);
  border-radius: 8px;
  background: color-mix(in srgb, var(--kind) 18%, transparent);
}
.lt__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.lt__name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.loot__none {
  margin: 0;
  font-size: 14px;
}
.loot__say {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
}
.loot__more {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.loot__find {
  flex: 1 1 100%;
}
.coin {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 38px;
  padding: 0 11px 0 6px;
  font-size: 13px;
  font-weight: 700;
  border-radius: 19px;
  background: color-mix(in srgb, var(--coin) 24%, transparent);
}
.coin input {
  width: 38px;
  font-size: 15px;
  font-weight: 800;
  text-align: right;
}
.loot__who {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.face {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 4px;
  min-width: 68px;
  padding: 7px 8px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 12px;
}
.face:hover {
  background: rgba(var(--v-theme-primary), 0.22);
}
.split {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px 0 11px;
  margin-left: auto;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1.5px dashed #c9a45a;
  border-radius: 19px;
}
.split:hover {
  background: rgba(201, 164, 90, 0.2);
}
</style>
