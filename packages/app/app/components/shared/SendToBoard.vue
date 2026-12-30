<template>
  <!-- Any entry, picture or page: On deck for later, straight onto a player board, or a card on one of the dashboards -->
  <v-menu v-if="campaign.activeCampaignIdNumber" @update:model-value="open => open && load()">
    <template #activator="{ props: menu }">
      <v-btn v-bind="menu" :icon="onlyDashboards ? 'mdi-view-dashboard-outline' : 'mdi-bulletin-board'" :size="size" variant="text" :aria-label="$t(onlyDashboards ? 'dashboardBoards.toOne' : 'playerBoard.send')" :title="$t(onlyDashboards ? 'dashboardBoards.toOne' : 'playerBoard.send')" @click.stop />
    </template>
    <v-list density="compact" min-width="220">
      <template v-if="!onlyDashboards">
        <v-list-subheader v-if="dashboards.length">{{ $t('nav.playerBoard') }}</v-list-subheader>
        <v-list-item prepend-icon="mdi-tray-arrow-down" :title="$t('playerBoard.deck')" :subtitle="$t('playerBoard.sendDeck')" @click="send(null, $t('playerBoard.deck'))" />
        <v-divider v-if="store.boards.length" class="my-1" />
        <v-list-item v-for="b in store.boards" :key="b.id" prepend-icon="mdi-pin" :title="b.name" @click="send(b.id, b.name)">
          <template v-if="store.isLive('board', b.id)" #append><span class="live">{{ $t('playerBoard.onStream') }}</span></template>
        </v-list-item>
      </template>
      <template v-if="dashboards.length">
        <v-divider v-if="!onlyDashboards" class="my-1" />
        <v-list-subheader>{{ $t('dashboardBoards.toOne') }}</v-list-subheader>
        <v-list-item v-for="d in dashboards" :key="d.id" :prepend-icon="d.icon" :title="d.name" @click="put(d, card!)" />
      </template>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { EntryCardConfig } from '~~/types/dashboard'

const props = withDefaults(defineProps<{ entityId?: number | null, /** A picture of its own: its name in the uploads folder */ image?: string | null, title?: string | null, /** One written page of the entry, instead of the entry itself */ page?: { id: number, title: string } | null, /** The DM's own: never on a player board */ onlyDashboards?: boolean, size?: 'x-small' | 'small' | 'default' }>(), { entityId: null, image: null, title: null, page: null, size: 'small' })
const store = usePlayerBoardStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const story = useStoryBoardStore()
const { tabs, load: loadTabs, put } = usePutOnDashboard()
/** As a card on a dashboard; a loose picture can't be one */
const card = computed<EntryCardConfig | null>(() => {
  if (!props.entityId) return null
  if (props.page) return { document: props.page.id, id: props.entityId, name: props.page.title }
  const entry = story.entities.find(e => e.id === props.entityId)
  return { entry: entry?.type ?? '', id: props.entityId, name: entry?.name ?? '' }
})
const dashboards = computed(() => (card.value ? tabs.value : []))
const load = () => Promise.all([store.load(campaign.activeCampaignIdNumber), loadTabs()])

async function send(board: number | null, name: string) {
  try {
    await store.addCard(props.page ? { kind: 'page', board_id: board, document_id: props.page.id } : { kind: 'photo', board_id: board, ...(props.image ? { image: props.image.replace(/^\/uploads\//, ''), title: props.title } : { entity_id: props.entityId }) })
    snackbar.success(t('playerBoard.sent', { name }))
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
  }
}
</script>

<style scoped>
.live {
  padding: 1px 8px;
  margin-left: 10px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  background: #c0392f;
  border-radius: 20px;
}
</style>
