<template>
  <div>
    <v-progress-linear v-if="loading && !inventory" indeterminate class="mb-3" />

    <template v-else-if="inventory">
      <div class="top">
        <PlayerPurse ref="purseRef" :player-id="playerId" />
        <BagWeight v-if="!npc" :carried="carried" :strength="inventory.strength" :thresholds="inventory.thresholds" class="top__load" />
        <div v-if="!npc && ac != null" class="top__ac" :style="{ color: tone('#4f8fe0') }">
          <v-icon size="46">mdi-shield</v-icon><strong>{{ ac }}</strong>
          <v-tooltip activator="parent" location="bottom">{{ $t('inventory.acFollows') }}</v-tooltip>
        </div>
        <v-menu v-if="npc" v-model="looting" :close-on-content-click="false" location="bottom end" width="520" max-width="94vw">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" color="primary" variant="tonal" class="text-none" prepend-icon="mdi-sack">{{ $t('loot.title') }}</v-btn>
          </template>
          <v-card border elevation="8" class="overflow-y-auto"><PlayersLootCard :from="playerId" :title="$t('loot.open', { name: npc })" @close="looting = false" @changed="reloadAll" /></v-card>
        </v-menu>
      </div>

      <!-- What sort of thing? Only the kinds they have -->
      <div class="filters">
        <v-text-field v-if="inventory.items.length > 12" v-model="search" :placeholder="$t('common.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="solo-filled" flat hide-details clearable rounded="pill" class="filters__find" />
        <button v-for="k in kinds" :key="k.kind" type="button" class="bare kind" :class="{ 'kind--on': only === k.kind }" :style="{ '--kind': tone(ITEM_KIND_LOOKS[k.kind].color) }" :aria-pressed="only === k.kind" @click="only = only === k.kind ? null : k.kind">
          <v-icon size="17">{{ ITEM_KIND_LOOKS[k.kind].icon }}</v-icon>{{ $t(`inventory.kinds.${k.kind}`) }}<small>{{ k.count }}</small>
        </button>
        <button type="button" class="bare kind kind--add" :aria-expanded="showAdd" @click="showAdd = !showAdd"><v-icon size="17">{{ showAdd ? 'mdi-chevron-up' : 'mdi-plus' }}</v-icon>{{ $t('inventory.addItem') }}</button>
      </div>

      <div v-if="showAdd" class="d-flex align-center ga-2 mb-3">
        <v-autocomplete
          v-model:search="quickItemSearch"
          v-model="addItemId"
          :items="availableItems"
          item-title="name"
          item-value="id"
          :label="$t('inventory.addItem')"
          density="compact"
          variant="outlined"
          hide-details
          autofocus
          clearable
          class="flex-grow-1"
        >
          <template #no-data>
            <SharedCreateFromSearch :search="quickItemSearch" type="Item" @created="quickItemCreated" />
          </template>
        </v-autocomplete>
        <v-text-field v-model.number="addQuantity" type="number" min="1" :label="$t('inventory.columns.qty')" density="compact" variant="outlined" hide-details max-width="80" />
        <v-btn color="primary" :disabled="!addItemId" :loading="adding" @click="addItem">{{ $t('common.add') }}</v-btn>
      </div>

      <div v-if="shown.length" class="bag">
        <BagItem
          v-for="row in shown"
          :key="row.relation_id"
          :row="row"
          :open="openId === row.relation_id"
          :others="others"
          @toggle="openId = openId === row.relation_id ? null : row.relation_id"
          @save="save(row, $event)"
          @weight="saveWeight(row, $event)"
          @armor="saveArmor(row, $event)"
          @bonuses="saveBonuses(row, $event)"
          @kind="saveKind(row, $event)"
          @give="(to, n) => give(row, to, n)"
          @drop="removeRow(row)"
        />
      </div>
      <div v-else class="text-medium-emphasis py-2">{{ $t('inventory.empty') }}</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import BagItem from '~/components/players/BagItem.vue'
import BagWeight from '~/components/players/BagWeight.vue'
import PlayerPurse from '~/components/players/PlayerPurse.vue'
import { serializeInventoryNotes, totalCarried, type InventoryEntry, type PlayerInventory } from '~~/types/inventory'
import { bonusesOf, type ItemBonus } from '~~/types/item-bonus'
import { ITEM_KINDS, ITEM_KIND_LOOKS, itemKind, type ItemKind } from '~~/types/item-kinds'

/** A champion's bag, or with `npc` (their name) what someone else has on them: no weight, but it can be looted */
const props = defineProps<{ playerId: number, npc?: string }>()
const emit = defineEmits<{ changed: [] }>()

const entitiesStore = useEntitiesStore()
const campaignStore = useCampaignStore()
const snackbarStore = useSnackbarStore()
const party = usePartyStore()
const tone = useThemeTone()
const { t } = useI18n()
const { weightToDisplay, weightFromDisplay } = useUnits()

const inventory = ref<PlayerInventory | null>(null)
const purseRef = ref<{ reload: () => Promise<void> } | null>(null)
const loading = ref(false)
const only = ref<ItemKind | null>(null)
const looting = ref(false)
const search = ref('')
const openId = ref<number | null>(null)
const showAdd = ref(false)
const adding = ref(false)
const addItemId = ref<number | null>(null)
const addQuantity = ref(1)

const carried = computed(() => totalCarried(inventory.value?.items ?? []))
const others = computed(() => party.party.filter(p => p.id !== props.playerId))
const ac = computed(() => party.byId(props.playerId)?.ac)
const kindOf = (i: InventoryEntry) => itemKind(i.item_type, i.name)
const kinds = computed(() => ITEM_KINDS
  .map(kind => ({ kind, count: inventory.value?.items.filter(i => kindOf(i) === kind).length ?? 0 }))
  .filter(k => k.count))
/** Same kinds together, in the order of the filters */
const shown = computed(() => (inventory.value?.items ?? [])
  .filter(i => (!only.value || kindOf(i) === only.value) && i.name.toLowerCase().includes((search.value ?? '').trim().toLowerCase()))
  .sort((a, b) => ITEM_KINDS.indexOf(kindOf(a)) - ITEM_KINDS.indexOf(kindOf(b)) || a.name.localeCompare(b.name)))
// The last one of a kind left the bag: back to everything
watch(kinds, (list) => {
  if (only.value && !list.some(k => k.kind === only.value)) only.value = null
})

const availableItems = computed(() =>
  (entitiesStore.items ?? [])
    .filter(i => !i.archived_at)
    .map(i => ({ id: i.id, name: i.name }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)

async function load() {
  if (!props.playerId) return
  const id = props.playerId
  loading.value = true
  try {
    const bag = await $fetch<PlayerInventory>(`/api/players/${id}/inventory`)
    if (id === props.playerId) inventory.value = bag
  }
  catch (error) {
    console.error('Failed to load inventory:', error)
    inventory.value = null
  }
  finally {
    loading.value = false
  }
}
watch(() => props.playerId, () => {
  inventory.value = null
  only.value = null
  search.value = ''
  openId.value = null
  load()
}, { immediate: true })
// Changed somewhere else (Claude, a potion from the party bar): refresh in place
const { version: liveVersion, refreshAll } = useLiveRefresh()
const { bonusText } = useItemBonus()
watch(liveVersion, () => {
  load()
  purseRef.value?.reload()
})

onMounted(async () => {
  const campaignId = campaignStore.activeCampaignId
  if (campaignId && (!entitiesStore.items || entitiesStore.items.length === 0)) {
    await entitiesStore.fetchItems(campaignId)
  }
})

/** Tell the page, and let the party bar see the new weight right away */
async function changed() {
  emit('changed')
  const was = ac.value
  const who = props.playerId
  await party.load(campaignStore.activeCampaignIdNumber)
  if (who === props.playerId && was != null && ac.value != null && was !== ac.value) snackbarStore.info(t('inventory.acNow', { was, now: ac.value }))
}
function failed(error: unknown) {
  console.error('Failed to save the bag:', error)
  snackbarStore.error(t('inventory.saveError'))
}

async function save(row: InventoryEntry, change: Partial<InventoryEntry>) {
  if (change.quantity !== undefined && change.quantity < 1) return
  const before = { quantity: row.quantity, equipped: row.equipped, text: row.text, missing: row.missing }
  Object.assign(row, change)
  try {
    await $fetch<unknown>(`/api/entity-relations/${row.relation_id}` as string, {
      method: 'PATCH',
      body: { relationType: row.relation_type, notes: serializeInventoryNotes(row) },
    })
    changed()
    // Their sheet moved too: say what, and let everything that shows it look again
    const adds = props.npc ? [] : bonusesOf(row)
    if (adds.length && row.equipped !== before.equipped) {
      snackbarStore.info(t(row.equipped ? 'itemBonus.nowOn' : 'itemBonus.nowOff', { item: row.name, what: adds.map(bonusText).join(', ') }))
      refreshAll()
    }
  }
  catch (error) {
    Object.assign(row, before)
    failed(error)
  }
}

async function saveWeight(row: InventoryEntry, value: string) {
  const typed = value === '' ? null : Number(value)
  // Unchanged → nothing to do (avoids rounding drift between lb and kg)
  if (typed === weightToDisplay(row.weight)) return
  const pounds = weightFromDisplay(typed)
  if (typed !== null && pounds === null) return // not a valid number: leave it
  try {
    await $fetch<unknown>(`/api/items/${row.item_id}/weight` as string, { method: 'PATCH', body: { weight: pounds } })
    // Weight belongs to the item, so every row of the same item changes
    for (const r of inventory.value?.items ?? []) if (r.item_id === row.item_id) r.weight = pounds
    const stored = entitiesStore.items?.find(i => i.id === row.item_id)
    if (stored) stored.metadata = { ...(stored.metadata ?? {}), weight: pounds }
    changed()
  }
  catch (error) {
    failed(error)
  }
}

async function saveArmor(row: InventoryEntry, value: string) {
  const typed = value === '' ? null : Math.round(Number(value))
  if (typed === row.armor_class || (typed !== null && !(typed >= 0 && typed <= 30))) return
  try {
    await $fetch<unknown>(`/api/items/${row.item_id}/armor` as string, { method: 'PATCH', body: { armor_class: typed } })
    for (const r of inventory.value?.items ?? []) if (r.item_id === row.item_id) r.armor_class = typed
    changed()
  }
  catch (error) {
    failed(error)
  }
}

async function saveBonuses(row: InventoryEntry, bonuses: ItemBonus[] | null) {
  try {
    await $fetch<unknown>(`/api/items/${row.item_id}/bonuses` as string, { method: 'PATCH', body: { bonuses } })
    for (const r of inventory.value?.items ?? []) if (r.item_id === row.item_id) r.bonuses = bonuses
    changed()
    if (row.equipped) refreshAll()
  }
  catch (error) {
    failed(error)
  }
}

async function saveKind(row: InventoryEntry, kind: ItemKind) {
  const before = row.item_type
  row.item_type = ITEM_KIND_LOOKS[kind].type
  try {
    await $fetch<unknown>(`/api/items/${row.item_id}/kind` as string, { method: 'PATCH', body: { kind } })
    changed()
  }
  catch (error) {
    row.item_type = before
    failed(error)
  }
}

async function give(row: InventoryEntry, to: number, quantity: number) {
  try {
    await $fetch<unknown>(`/api/players/${props.playerId}/give` as string, { method: 'POST', body: { relationId: row.relation_id, to, quantity } })
    snackbarStore.success(t('inventory.given', { item: row.name, name: party.byId(to)?.name ?? '' }))
    openId.value = null
    await load()
    changed()
  }
  catch (error) {
    failed(error)
  }
}

async function removeRow(row: InventoryEntry) {
  try {
    await $fetch<unknown>(`/api/entity-relations/${row.relation_id}` as string, { method: 'DELETE' })
    if (inventory.value) inventory.value.items = inventory.value.items.filter(r => r.relation_id !== row.relation_id)
    changed()
  }
  catch (error) {
    failed(error)
  }
}

async function addItem() {
  if (!addItemId.value) return
  const quantity = Math.max(1, Math.floor(Number(addQuantity.value) || 1))
  // Already carrying it → just raise the quantity
  const existing = inventory.value?.items.find(r => r.item_id === addItemId.value)
  adding.value = true
  try {
    if (existing) await save(existing, { quantity: existing.quantity + quantity })
    else {
      await $fetch<unknown>('/api/entity-relations' as string, {
        method: 'POST',
        body: { fromEntityId: props.playerId, toEntityId: addItemId.value, relationType: 'carries', notes: { quantity, equipped: false } },
      })
      await load()
      changed()
    }
    addItemId.value = null
    addQuantity.value = 1
  }
  catch (error) {
    failed(error)
  }
  finally {
    adding.value = false
  }
}

const reloadAll = () => Promise.all([load(), purseRef.value?.reload()])
defineExpose({ reload: reloadAll })

// Typed a name that matches nothing → create it right from the list
const quickItemSearch = ref('')
function quickItemCreated(e: { id: number, name: string }) {
  addItemId.value = e.id
}
</script>

<style scoped>
.top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 28px;
  margin-bottom: 14px;
}
.top__ac {
  position: relative;
  display: grid;
  place-items: center;
}
.top__ac strong {
  position: absolute;
  font-size: 17px;
  color: #fff;
}
.top__load {
  flex: 1;
  min-width: 240px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.filters__find {
  flex: 0 1 200px;
}
.kind {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border-radius: 16px;
  background: color-mix(in srgb, var(--kind) 14%, transparent);
}
.kind .v-icon {
  color: var(--kind);
}
.kind small {
  opacity: 0.65;
}
.kind:hover {
  background: color-mix(in srgb, var(--kind) 28%, transparent);
}
.kind--on,
.kind--on:hover {
  background: color-mix(in srgb, var(--kind) 48%, transparent);
}
.kind--on .v-icon {
  color: inherit;
}
.kind--add {
  --kind: rgb(var(--v-theme-on-surface));
}
/* An open card takes the whole row; the ones after it fill the gap, nobody changes size */
.bag {
  display: grid;
  grid-auto-flow: dense;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  align-items: start;
  gap: 6px;
}
</style>
