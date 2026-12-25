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
        <v-chip v-else size="small" variant="tonal" prepend-icon="mdi-autorenew">{{ $t('stream.pages.inLog') }}<v-tooltip activator="parent" location="top">{{ $t('stream.pages.byItself') }}</v-tooltip></v-chip>
      </template>
      <StreamInObs v-else-if="stream.on && stream.hasPage(p.url)" :page="p" />
      <StreamAddBoard v-else-if="stream.on && p.key === 'player'" />
      <v-btn v-else-if="stream.on" size="small" variant="tonal" color="primary" prepend-icon="mdi-plus" @click="run(stream.addPage(p.name, p.url, p.width, p.height))">{{ $t('stream.pages.add') }}</v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { STREAM_PAGES } from '~/utils/streamRules'

const stream = useStreamStore()
const campaign = useCampaignStore()
const world = useWorldStore()
const snackbar = useSnackbarStore()
const run = useStreamAction()
const { t } = useI18n()

const origin = useRequestURL().origin
// An online DM Hero has a lock: OBS gets in with its own key in the address
const key = ref('')
onMounted(async () => {
  world.load(campaign.activeCampaignIdNumber)
  key.value = await $fetch<{ key?: string } | null>('/api/online/obs').then(r => (r?.key ? `&key=${r.key}` : ''), () => '')
})
watch(() => campaign.activeCampaignIdNumber, id => world.load(id))

const pages = computed(() => {
  const c = campaign.activeCampaignIdNumber
  return [
    ...STREAM_PAGES.map(p => ({ ...p, name: t(`stream.pages.${p.key}`), url: `${origin}${p.path}?campaign=${c}${key.value}` })),
    ...world.boards.filter(b => b.for_players).map(b => ({ key: 'board', name: b.name, icon: 'mdi-bulletin-board', width: 1200, height: 800, url: `${origin}/display/board?campaign=${c}&board=${b.id}${key.value}` })),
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
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  justify-content: flex-end;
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
.page__name {
  /* Buttons go under it before a name is ever cut into pieces */
  flex: 1 1 96px;
  min-width: min-content;
  padding-left: 6px;
}
</style>
