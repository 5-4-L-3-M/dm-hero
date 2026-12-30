<template>
  <div class="players">
    <!-- What lies in the map's place: the map, or one of the player boards -->
    <div class="switch">
      <button v-for="x in choices" :key="x.key" type="button" class="bare choice" :class="{ 'choice--on': x.on }" :aria-pressed="x.on" @click="run(store.show(x.live))">
        <span class="choice__pic" v-bind="x.back ?? {}">
          <img v-for="(src, i) in x.images" :key="i" :src="`/uploads/${src}`" alt="" />
          <v-icon v-if="!x.images.length && !x.back" size="26">{{ x.icon }}</v-icon>
          <b v-if="x.on" class="choice__live">{{ $t('playerBoard.live') }}</b>
        </span>
        <span class="choice__name">{{ x.name }}</span>
      </button>
      <NuxtLink to="/player-board" class="choice choice--add">
        <span class="choice__pic"><v-icon size="26">{{ store.boards.length ? 'mdi-pencil' : 'mdi-plus' }}</v-icon></span>
        <span class="choice__name">{{ $t(store.boards.length ? 'playerBoard.editBoards' : 'playerBoard.addBoard') }}</span>
      </NuxtLink>
    </div>
    <!-- A board that's on but can't be seen: say why, and put it right -->
    <div v-if="store.live && stream.on && !seen" class="missing">
      <v-icon size="22">mdi-eye-off</v-icon>
      <span>{{ $t(hidden ? 'stream.board.hidden' : stream.hasPage(url) ? 'stream.board.elsewhere' : 'stream.board.missing') }}</span>
      <v-btn v-if="hidden" size="small" variant="flat" color="primary" @click="obs(stream.reveal(hidden))">{{ $t('stream.board.show') }}</v-btn>
      <StreamAddBoard v-else />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CampaignMap } from '~~/types/map'
import { cardImage, type LiveBoard } from '~~/types/player-board'
import { BOARD_CSS } from '~~/types/player-board-look'

const store = usePlayerBoardStore()
const world = useWorldStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const stream = useStreamStore()
const obs = useStreamAction()
const url = usePlayerPageUrl()
const places = computed(() => stream.placesOf(url.value))
const seen = computed(() => places.value.some(p => p.on))
const hidden = computed(() => places.value[0] ?? null)
const mapImage = ref<string | null>(null)
async function load() {
  const campaignId = campaign.activeCampaignIdNumber
  if (!campaignId) return
  const [maps] = await Promise.all([
    $fetch<CampaignMap[]>('/api/maps', { query: { campaignId } }).catch(() => []),
    store.load(campaignId, true),
    world.load(campaignId),
  ])
  mapImage.value = (maps.find(m => !m.parent_map_id) ?? maps[0])?.image_url ?? null
}
useHead({ style: [{ key: 'player-board', innerHTML: BOARD_CSS }] })
onMounted(load)
watch(() => campaign.activeCampaignIdNumber, load)

interface Choice { key: string, name: string, icon: string, images: string[], back: ReturnType<typeof boardBack> | null, live: LiveBoard | null, on: boolean }
const choices = computed<Choice[]>(() => [
  { key: 'map', name: t('playerBoard.map'), icon: 'mdi-map', images: mapImage.value ? [mapImage.value] : [], back: null, live: null, on: store.loaded && !store.live },
  // A board looks like itself: its background and the first pictures on it
  ...store.boards.map(b => ({ key: `board-${b.id}`, name: b.name, icon: 'mdi-pin', images: store.on(b.id).flatMap(c => cardImage(c) ?? []).slice(0, 3), back: boardBack(b), live: { kind: 'board' as const, board_id: b.id }, on: store.isLive('board', b.id) })),
  ...store.shops.map(x => ({ key: `shop-${x.id}`, name: x.name, icon: 'mdi-store', images: x.image ? [x.image] : [], back: null, live: { kind: 'shop' as const, board_id: x.id }, on: store.isLive('shop', x.id) })),
  ...world.boards.filter(b => b.for_players).map(b => ({ key: `quest-${b.id}`, name: b.name, icon: b.icon, images: [], back: null, live: { kind: 'quest' as const, board_id: b.id }, on: store.isLive('quest', b.id) })),
])
async function run(action: Promise<unknown>) {
  try {
    await action
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
    await load()
  }
}
</script>

<style scoped>
.players {
  display: grid;
  gap: 12px;
}
.switch {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 12px;
}
.choice {
  display: grid;
  gap: 5px;
  align-content: start;
  color: inherit;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}
.choice__pic {
  position: relative;
  display: flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
  height: 72px;
  overflow: hidden;
  background-color: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 10px;
  box-shadow: 0 0 0 1px rgba(var(--v-theme-on-surface), 0.2);
}
.choice__pic img {
  width: 34px;
  height: 46px;
  object-fit: cover;
  object-position: 50% 20%;
  border: 2px solid #f7f1e3;
}
.choice__pic img:only-of-type {
  width: 100%;
  height: 100%;
  border: 0;
}
.choice__pic[class*='pb--'] img:only-of-type {
  width: 42px;
  height: 54px;
  border: 2px solid #f7f1e3;
}
.choice:hover .choice__pic,
.choice:focus-visible .choice__pic {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}
.choice--on .choice__pic,
.choice--on:hover .choice__pic {
  box-shadow: 0 0 0 3px #c0392f;
}
.choice__live {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 1px 7px;
  font-size: 11px;
  letter-spacing: 0.6px;
  color: #fff;
  background: #c0392f;
  border-radius: 5px;
}
.choice__name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.choice--add .choice__pic {
  background: none;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.3);
  box-shadow: none;
}
.missing {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 10px 14px;
  font-size: 14px;
  font-weight: 600;
  background: rgba(var(--v-theme-warning), 0.16);
  border-radius: 12px;
}
.missing .v-icon {
  color: rgb(var(--v-theme-warning));
}
.missing span {
  flex: 1;
  min-width: 160px;
}
</style>
