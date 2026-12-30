<template>
  <!-- A letter or book page is held up on the stream: down again from wherever you are -->
  <v-btn v-if="store.page" size="small" variant="flat" color="error" class="mr-2" prepend-icon="mdi-script-text-outline" append-icon="mdi-close" @click="down">
    {{ $t('pages.onStream') }}<v-tooltip activator="parent" location="bottom">{{ $t('pages.takeDown') }}</v-tooltip>
  </v-btn>
</template>

<script setup lang="ts">
const store = usePlayerBoardStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
watch(() => campaign.activeCampaignIdNumber, id => void store.load(id).catch(() => {}), { immediate: true })
const down = () => store.showPage(null).catch(() => snackbar.error(t('playerBoard.saveError')))
</script>
