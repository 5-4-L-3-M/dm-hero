<template>
  <!-- The app's own pages for the stream: what's in OBS already, and one click for the rest -->
  <div class="pages">
    <div v-for="p in pages" :key="p.url" class="page">
      <span class="page__icon"><v-icon size="20">{{ p.icon }}</v-icon></span>
      <span class="page__name">{{ p.name }}</span>
      <v-btn icon="mdi-open-in-new" size="x-small" variant="text" :href="p.url" target="_blank" :aria-label="$t('stream.pages.look')" :title="$t('stream.pages.look')" />
      <v-btn icon="mdi-content-copy" size="x-small" variant="text" :aria-label="$t('stream.pages.copy')" :title="$t('stream.pages.copy')" @click="copy(p.url)" />
      <!-- The fight log turns into this by itself, so a second box would only cover something -->
      <template v-if="p.key === 'world' && logThere">
        <v-btn v-if="stream.shownPage(p.url)" size="small" variant="tonal" color="warning" prepend-icon="mdi-eye-off" @click="run(stream.toggleItem(stream.shownPage(p.url)!))">{{ $t('stream.pages.hideExtra') }}</v-btn>
        <span v-else class="page__auto"><v-icon size="16">mdi-autorenew</v-icon>{{ $t('stream.pages.byItself') }}</span>
      </template>
      <v-chip v-else-if="stream.on && stream.hasPage(p.url)" size="small" color="success" variant="tonal" prepend-icon="mdi-check">{{ $t('stream.pages.there') }}</v-chip>
      <!-- The player board belongs exactly on the map: say which source that is and it fits itself -->
      <v-menu v-else-if="stream.on && p.key === 'player'">
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" size="small" variant="tonal" color="primary" prepend-icon="mdi-plus">{{ $t('stream.pages.add') }}</v-btn>
        </template>
        <v-list density="compact">
          <v-list-subheader>{{ $t('stream.pages.whichMap') }}</v-list-subheader>
          <v-list-item v-for="i in stream.items" :key="i.id" :prepend-icon="sourceIcon(i.kind)" :title="i.name" @click="run(stream.addPageOver(p.name, p.url, i))" />
          <v-divider class="my-1" />
          <v-list-item prepend-icon="mdi-fullscreen" :title="$t('stream.pages.whole')" @click="run(stream.addPage(p.name, p.url, p.width, p.height))" />
        </v-list>
      </v-menu>
      <v-btn v-else-if="stream.on" size="small" variant="tonal" color="primary" prepend-icon="mdi-plus" @click="run(stream.addPage(p.name, p.url, p.width, p.height))">{{ $t('stream.pages.add') }}</v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { sourceIcon, STREAM_PAGES } from '~/utils/streamRules'

const stream = useStreamStore()
const campaign = useCampaignStore()
const world = useWorldStore()
const snackbar = useSnackbarStore()
const run = useStreamAction()
const { t } = useI18n()

const origin = useRequestURL().origin
onMounted(() => world.load(campaign.activeCampaignIdNumber))
watch(() => campaign.activeCampaignIdNumber, id => world.load(id))

const pages = computed(() => {
  const c = campaign.activeCampaignIdNumber
  return [
    ...STREAM_PAGES.map(p => ({ ...p, name: t(`stream.pages.${p.key}`), url: `${origin}${p.path}?campaign=${c}` })),
    ...world.boards.filter(b => b.for_players).map(b => ({ key: 'board', name: b.name, icon: 'mdi-bulletin-board', width: 1200, height: 800, url: `${origin}/display/board?campaign=${c}&board=${b.id}` })),
  ]
})
const logThere = computed(() => {
  const log = pages.value.find(p => p.key === 'log')
  return stream.on && !!log && stream.hasPage(log.url)
})
async function copy(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    snackbar.success(t('stream.pages.copied'))
  }
  catch {
    snackbar.info(url, { timeout: 15000 })
  }
}
</script>

<style scoped>
.pages {
  display: grid;
  gap: 4px;
}
.page {
  display: flex;
  gap: 4px;
  align-items: center;
  min-height: 42px;
}
.page__icon {
  display: grid;
  width: 32px;
  height: 32px;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.14);
  border-radius: 9px;
  place-items: center;
}
.page__auto {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  font-size: 13px;
  opacity: 0.75;
}
.page__name {
  flex: 1;
  min-width: 0;
  padding-left: 6px;
  overflow-wrap: anywhere;
}
</style>
