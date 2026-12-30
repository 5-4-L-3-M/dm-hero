<template>
  <v-container fluid class="player-board">
    <UiPageHeader :title="$t('nav.playerBoard')" icon="mdi-bulletin-board" help="playerBoard">
      <template #actions>
        <v-menu v-if="tabBoard" :close-on-content-click="false" location="bottom end">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" variant="tonal" class="back"><span class="back__now"><span class="pb" v-bind="boardBack(tabBoard)" /></span>{{ $t('playerBoard.background') }}</v-btn>
          </template>
          <BoardBackgrounds :board="tabBoard" @change="patch => run(store.changeBoard(tabBoard!.id, patch))" />
        </v-menu>
        <v-btn v-if="tab && !store.isLive(tab.kind, tab.board_id)" color="primary" variant="flat" prepend-icon="mdi-cast" @click="show(tab)">{{ $t('playerBoard.showOnStream') }}</v-btn>
        <v-btn v-else-if="store.live" color="primary" variant="flat" prepend-icon="mdi-map" @click="show(null)">{{ $t('playerBoard.backToMap') }}</v-btn>
      </template>
    </UiPageHeader>

    <nav class="tabs">
      <button type="button" class="bare tab" @click="show(null)">
        <v-icon size="20">mdi-map</v-icon>{{ $t('playerBoard.map') }}<span v-if="!store.live && store.loaded" class="live">{{ $t('playerBoard.onStream') }}</span>
        <v-tooltip v-if="store.live" activator="parent" location="bottom">{{ $t('playerBoard.backToMap') }}</v-tooltip>
      </button>
      <template v-for="x in tabs" :key="`${x.kind}-${x.board_id}`">
        <v-menu :disabled="x.kind === 'quest' || !isTab(x)" :close-on-content-click="false" @update:model-value="open => open && (naming = x.name)">
          <template #activator="{ props: menu }">
            <button v-bind="isTab(x) ? menu : {}" type="button" class="bare tab" :class="{ 'tab--on': isTab(x) }" :aria-pressed="isTab(x)" @click="!isTab(x) && open(x)">
              <v-icon size="20">{{ x.icon }}</v-icon>{{ x.name }}<span v-if="store.isLive(x.kind, x.board_id)" class="live">{{ $t('playerBoard.onStream') }}</span>
              <v-icon v-if="isTab(x) && x.kind !== 'quest'" size="16" class="tab__more">mdi-chevron-down</v-icon>
            </button>
          </template>
          <v-card width="290" class="pa-3" border elevation="8">
            <v-switch v-if="x.kind === 'shop'" :model-value="shop?.show_name" :label="$t('shop.onBoard.name')" color="primary" density="compact" hide-details @update:model-value="on => run(store.tellShop(x.board_id, { show_name: !!on }))" />
            <v-text-field v-else v-model="naming" :label="$t('playerBoard.boardName')" variant="outlined" density="compact" hide-details maxlength="60" @blur="rename(x)" @keydown.enter="($event.target as HTMLInputElement).blur()" />
            <v-btn class="mt-2" size="small" variant="text" color="error" prepend-icon="mdi-delete-outline" @click="x.kind === 'shop' ? run(store.removeShop(x.board_id)) : (removing = x)">{{ $t(x.kind === 'shop' ? 'shop.onBoard.remove' : 'playerBoard.removeBoard') }}</v-btn>
          </v-card>
        </v-menu>
      </template>
      <v-menu v-model="adding" :close-on-content-click="false">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare tab tab--add"><v-icon size="20">mdi-plus</v-icon>{{ $t('playerBoard.addBoard') }}</button>
        </template>
        <v-card width="290" class="pa-3" border elevation="8">
          <v-text-field v-model="name" autofocus :label="$t('playerBoard.boardName')" variant="outlined" density="compact" hide-details maxlength="60" @keydown.enter="add">
            <template #append-inner><v-btn icon="mdi-plus" size="x-small" variant="text" :disabled="!name.trim()" :aria-label="$t('playerBoard.addBoard')" @click="add" /></template>
          </v-text-field>
        </v-card>
      </v-menu>
      <v-menu v-model="opening" :close-on-content-click="false">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare tab tab--add"><v-icon size="20">mdi-store-plus</v-icon>{{ $t('shop.onBoard.add') }}</button>
        </template>
        <v-card width="330" class="pa-3" border elevation="8">
          <v-text-field v-model="shopSearch" autofocus :placeholder="$t('shop.onBoard.find')" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details clearable />
          <div class="shops">
            <button v-for="f in foundShops" :key="f.id" type="button" class="bare shops__one" @click="addShop(f.id)">
              <span class="shops__pic"><img v-if="f.image" :src="`/uploads/${f.image}`" alt="" /><v-icon v-else>mdi-store</v-icon></span><b>{{ f.name }}</b>
            </button>
            <p v-if="!foundShops.length">{{ $t('shop.onBoard.none') }}</p>
          </div>
        </v-card>
      </v-menu>
    </nav>

    <LocationShopTab v-if="store.loaded && tab?.kind === 'shop'" :key="tab.board_id" :location-id="tab.board_id" :name="tab.name" board>
      <template #counter>
        <section class="box mb-4">
          <h2><v-icon size="19">mdi-cast</v-icon>{{ $t(store.isLive('shop', tab.board_id) ? 'playerBoard.seeNow' : 'playerBoard.wouldSee') }}</h2>
          <iframe class="mini" :src="`/display/player?campaign=${campaignId}&shop=${tab.board_id}`" :title="$t('playerBoard.wouldSee')" tabindex="-1" />
        </section>
      </template>
    </LocationShopTab>
    <div v-else-if="store.loaded" class="grid" :class="{ 'grid--one': tab?.kind === 'quest' }">
      <div class="grid__main">
        <template v-if="tab?.kind === 'quest'">
          <iframe :key="tab.board_id" class="quest" :src="`/display/board?campaign=${campaignId}&board=${tab.board_id}`" :title="tab.name" />
          <v-btn class="mt-3" variant="tonal" prepend-icon="mdi-pencil" :to="`/quests?board=${tab.board_id}`">{{ $t('playerBoard.editInQuests') }}</v-btn>
        </template>
        <BoardDesk v-else ref="desk" :board-id="tab?.board_id ?? null" @find="tab || !store.loaded ? finder?.focus() : (adding = true)" />
      </div>
      <aside v-if="tab?.kind !== 'quest'" class="grid__side">
        <section v-if="tab" class="box">
          <h2><v-icon size="19">mdi-cast</v-icon>{{ $t(store.isLive('board', tab.board_id) ? 'playerBoard.seeNow' : 'playerBoard.wouldSee') }}</h2>
          <!-- The very page OBS shows, so this can't be wrong -->
          <iframe :key="tab.board_id" class="mini" :src="`/display/player?campaign=${campaignId}&board=${tab.board_id}`" :title="$t('playerBoard.wouldSee')" tabindex="-1" />
        </section>
        <section class="box">
          <h2><v-icon size="19">mdi-magnify</v-icon>{{ $t('playerBoard.find.title') }}</h2>
          <BoardFinder ref="finder" :board-id="tab?.board_id ?? null" @grab="(e, f) => desk?.carry(e, f.card, f.name, f.image)" />
        </section>
      </aside>
    </div>

    <UiDeleteConfirmDialog :model-value="!!removing" :title="$t('playerBoard.removeBoard')" :message="$t('playerBoard.removeText', { name: removing?.name ?? '' })" @update:model-value="removing = null" @cancel="removing = null" @confirm="remove" />
  </v-container>
</template>

<script setup lang="ts">
import LocationShopTab from '~/components/locations/LocationShopTab.vue'
import type { LiveBoard } from '~~/types/player-board'
import { BOARD_CSS } from '~~/types/player-board-look'

/** What players see on the stream where the map is: boards of photos, notes and strings, put together at the table */
type Tab = LiveBoard & { name: string, icon: string }
useHead({ style: [{ key: 'player-board', innerHTML: BOARD_CSS }] })
const store = usePlayerBoardStore()
const world = useWorldStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const campaignId = computed(() => campaign.activeCampaignIdNumber)
const load = () => Promise.all([store.load(campaignId.value, true), world.load(campaignId.value)])
onMounted(load)
// Back from OBS, where the board's spot may have changed
onMounted(() => window.addEventListener('focus', load))
onBeforeUnmount(() => window.removeEventListener('focus', load))
watch(campaignId, load)

const tabs = computed<Tab[]>(() => [
  ...store.boards.map(b => ({ kind: 'board' as const, board_id: b.id, name: b.name, icon: 'mdi-pin' })),
  ...store.shops.map(x => ({ kind: 'shop' as const, board_id: x.id, name: x.name, icon: 'mdi-store' })),
  ...world.boards.filter(b => b.for_players).map(b => ({ kind: 'quest' as const, board_id: b.id, name: b.name, icon: b.icon })),
])
/** The one in the address, else what's on the stream, else the first */
const tab = computed(() => {
  const [kind, id] = String(route.query.on ?? '').split('-')
  return tabs.value.find(x => x.kind === kind && x.board_id === Number(id))
    ?? tabs.value.find(x => x.kind === store.live?.kind && x.board_id === store.live.board_id)
    ?? tabs.value.find(x => x.kind === 'board') ?? null
})
const tabBoard = computed(() => (tab.value?.kind === 'board' && store.boards.find(b => b.id === tab.value!.board_id)) || null)
const isTab = (x: Tab) => tab.value?.kind === x.kind && tab.value.board_id === x.board_id
const open = (x: LiveBoard) => router.replace({ query: { on: `${x.kind}-${x.board_id}` } })

async function run(action: Promise<unknown>) {
  try {
    await action
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
    await store.load(campaignId.value, true)
  }
}
/** Stays on the tab that's open, also when the map goes back on */
async function show(x: LiveBoard | null) {
  if (tab.value) open(tab.value)
  await run(store.show(x && { kind: x.kind, board_id: x.board_id }))
}

const shop = computed(() => (tab.value?.kind === 'shop' && store.shops.find(x => x.id === tab.value!.board_id)) || null)
const opening = ref(false)
const shopSearch = ref<string | null>('')
const foundShops = ref<{ id: number, name: string, image: string | null }[]>([])
watch([opening, shopSearch], async ([on]) => {
  if (on) foundShops.value = await $fetch<typeof foundShops.value>('/api/player-board/shops' as string, { query: { campaignId: campaignId.value, q: shopSearch.value || undefined } }).catch(() => [])
})
async function addShop(id: number) {
  opening.value = false
  await run(store.addShop(id).then(() => open({ kind: 'shop', board_id: store.shops.some(x => x.id === id) ? id : store.shops.at(-1)!.id })))
}

const adding = ref(false)
const name = ref('')
async function add() {
  if (!name.value.trim()) return
  adding.value = false
  await run(store.addBoard(name.value.trim()).then(id => open({ kind: 'board', board_id: id })))
  name.value = ''
}
const naming = ref('')
function rename(x: Tab) {
  if (x.kind !== 'board') return
  if (naming.value.trim() && naming.value.trim() !== x.name) run(store.changeBoard(x.board_id, { name: naming.value.trim() }))
}
const removing = ref<Tab | null>(null)
async function remove() {
  const x = removing.value
  removing.value = null
  if (x) await run(store.removeBoard(x.board_id))
}

const desk = ref<{ carry: (e: PointerEvent, card: object, name: string, image: string | null) => void } | null>(null)
const finder = ref<{ focus: () => void } | null>(null)
</script>

<style scoped>
.player-board {
  container-type: inline-size;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0 16px;
}
.tab {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 9px 16px;
  font-size: 16px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 12px;
}
.tab:hover {
  background: rgba(var(--v-theme-primary), 0.14);
}
.tab--on,
.tab--on:hover {
  background: rgba(var(--v-theme-primary), 0.24);
  box-shadow: inset 0 -3px rgb(var(--v-theme-primary));
}
.tab--add {
  background: none;
  outline: 2px dashed rgba(var(--v-theme-on-surface), 0.22);
  outline-offset: -2px;
}
.shops {
  max-height: 340px;
  margin-top: 8px;
  overflow-y: auto;
}
.shops__one {
  display: flex;
  gap: 11px;
  align-items: center;
  width: 100%;
  padding: 6px;
  text-align: left;
  border-radius: 10px;
}
.shops__one:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.shops__pic {
  display: grid;
  flex: none;
  width: 44px;
  height: 44px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 9px;
  place-items: center;
}
.shops__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.tab__more {
  opacity: 0.7;
}
.live {
  padding: 2px 9px;
  font-size: 12px;
  letter-spacing: 0.4px;
  color: #fff;
  background: #c0392f;
  border-radius: 20px;
}
.back__now {
  position: relative;
  width: 34px;
  height: 22px;
  margin-right: 9px;
  overflow: hidden;
  border-radius: 5px;
}
.back__now .pb {
  box-shadow: none;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 18px;
  align-items: start;
}
.grid__side {
  display: grid;
  gap: 16px;
}
.box {
  min-width: 0;
  padding: 14px;
  background: rgba(var(--v-theme-on-surface), 0.04);
  border-radius: 16px;
}
.box h2 {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
  font-size: 16px;
  font-weight: 700;
}
.mini,
.quest {
  display: block;
  width: 100%;
  aspect-ratio: v-bind('store.ratio');
  background: transparent;
  border: 0;
  border-radius: 10px;
}
.mini {
  pointer-events: none;
}
.grid--one {
  grid-template-columns: minmax(0, 1fr);
}
@container (max-width: 1000px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
