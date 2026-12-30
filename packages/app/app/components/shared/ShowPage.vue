<template>
  <!-- One written page to the players: a look at it first, then it's on stream until it's taken down -->
  <span class="d-inline-flex align-center" @click.stop @keydown.stop>
    <button v-if="doc.shown_at" type="button" class="bare seen" :aria-label="$t('pages.seen')" @click="mark(false)"><v-icon size="18">mdi-eye-check</v-icon><v-tooltip activator="parent" location="top">{{ $t('pages.seen') }}<br />{{ $t('pages.seenUndo') }}</v-tooltip></button>
    <v-btn v-if="live" size="small" variant="flat" color="error" prepend-icon="mdi-cast-off" @click="show(null)">{{ $t('pages.takeDown') }}</v-btn>
    <v-btn v-else size="small" variant="tonal" color="primary" prepend-icon="mdi-cast" @click="look">{{ $t('pages.show') }}</v-btn>
    <v-dialog v-model="open" max-width="1000">
      <v-card border class="pa-4">
        <iframe v-if="open" class="look" :src="`/display/player?campaign=${campaign.activeCampaignIdNumber}&page=${doc.id}`" :title="$t('pages.wouldSee')" tabindex="-1" />
        <div class="d-flex align-center flex-wrap ga-2 mt-4">
          <span class="look__note" :class="{ 'look__note--long': long }"><v-icon size="19">{{ long ? 'mdi-text-long' : 'mdi-eye' }}</v-icon>{{ $t(long ? 'pages.long' : 'pages.wouldSee') }}</span>
          <v-spacer />
          <v-btn variant="text" @click="open = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn variant="flat" color="primary" prepend-icon="mdi-cast" :loading="busy" @click="show(doc.id)">{{ $t('pages.put') }}</v-btn>
        </div>
      </v-card>
    </v-dialog>
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{ doc: { id: number, content?: string | null, shown_at?: string | null } }>()
const emit = defineEmits<{ seen: [at: string | null] }>()
const store = usePlayerBoardStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const open = ref(false)
const busy = ref(false)
const live = computed(() => store.page === props.doc.id)
/** More than fits a stream picture in readable words */
const long = computed(() => (props.doc.content ?? '').length > 1800)
onMounted(() => store.load(campaign.activeCampaignIdNumber))

async function run(action: () => Promise<unknown>) {
  busy.value = true
  try {
    await action()
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
  }
  busy.value = false
}
const look = () => run(async () => {
  await store.load(campaign.activeCampaignIdNumber)
  open.value = true
})
const show = (id: number | null) => run(async () => {
  const at = await store.showPage(id)
  if (id) emit('seen', at)
  open.value = false
})
const mark = (seen: boolean) => run(async () => emit('seen', await store.markPage(props.doc.id, seen)))
</script>

<style scoped>
.look {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  pointer-events: none;
  background: #1b1d22;
  border: 0;
  border-radius: 10px;
}
.look__note {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
}
.look__note--long {
  color: rgb(var(--v-theme-warning));
}
.seen {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  color: rgb(var(--v-theme-success));
  cursor: pointer;
}
</style>
