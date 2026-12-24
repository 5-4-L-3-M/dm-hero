<template>
  <!-- Anything with a face or a photo: keep it On deck for later, or straight onto a board -->
  <v-menu v-if="campaign.activeCampaignIdNumber" @update:model-value="open => open && store.load(campaign.activeCampaignIdNumber)">
    <template #activator="{ props: menu }">
      <v-btn v-bind="menu" icon="mdi-bulletin-board" :size="size" variant="text" :aria-label="$t('playerBoard.send')" :title="$t('playerBoard.send')" @click.stop />
    </template>
    <v-list density="compact" min-width="220">
      <v-list-item prepend-icon="mdi-tray-arrow-down" :title="$t('playerBoard.deck')" :subtitle="$t('playerBoard.sendDeck')" @click="send(null, $t('playerBoard.deck'))" />
      <v-divider v-if="store.boards.length" class="my-1" />
      <v-list-item v-for="b in store.boards" :key="b.id" prepend-icon="mdi-pin" :title="b.name" @click="send(b.id, b.name)">
        <template v-if="store.isLive('board', b.id)" #append><span class="live">{{ $t('playerBoard.onStream') }}</span></template>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ entityId?: number | null, /** A picture of its own: its name in the uploads folder */ image?: string | null, title?: string | null, size?: 'x-small' | 'small' | 'default' }>(), { entityId: null, image: null, title: null, size: 'small' })
const store = usePlayerBoardStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()

async function send(board: number | null, name: string) {
  try {
    await store.addCard({ kind: 'photo', board_id: board, ...(props.image ? { image: props.image.replace(/^\/uploads\//, ''), title: props.title } : { entity_id: props.entityId }) })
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
