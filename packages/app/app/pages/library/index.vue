<template>
  <v-container fluid>
    <UiPageHeader :title="$t('nav.library')" icon="mdi-script-text-outline" :count="pages.length" help="library">
      <template #actions>
        <v-btn color="primary" prepend-icon="mdi-plus" @click="edit(null)">{{ $t('pages.add') }}</v-btn>
      </template>
    </UiPageHeader>
    <SharedListBar :list="bar" />

    <div v-if="bar.view === 'grid'" class="shelf">
      <button v-for="p in bar.shown" :key="p.id" type="button" class="bare leaf" :class="{ 'leaf--on': p.id === openId }" @click="openId = p.id">
        <span class="leaf__paper"><v-icon v-if="p.file_type === 'pdf'" size="44">mdi-file-pdf-box</v-icon><template v-else>{{ peek(p) }}</template></span>
        <span class="leaf__foot">
          <img v-if="p.entity_image" :src="`/uploads/${p.entity_image}`" alt="" loading="lazy" /><SharedEntityIcon v-else :id="p.entity_id" :type="p.entity_type" size="22" />
          <span class="leaf__name"><b>{{ p.title }}</b><small>{{ p.entity_name }}</small></span>
          <v-icon v-if="p.shown_at" size="19" color="success" :title="$t('pages.seen')">mdi-eye-check</v-icon>
        </span>
      </button>
    </div>
    <div v-else class="rows">
      <button v-for="p in bar.shown" :key="p.id" type="button" class="bare row" :class="{ 'row--on': p.id === openId }" @click="openId = p.id">
        <img v-if="p.entity_image" :src="`/uploads/${p.entity_image}`" alt="" loading="lazy" /><SharedEntityIcon v-else :id="p.entity_id" :type="p.entity_type" size="22" />
        <b>{{ p.title }}</b><small>{{ p.entity_name }}</small><v-spacer />
        <v-icon v-if="p.shown_at" size="19" color="success" :title="$t('pages.seen')">mdi-eye-check</v-icon>
      </button>
    </div>
    <p v-if="loaded && !bar.shown.length" class="text-center text-medium-emphasis py-12">{{ $t(pages.length ? 'listBar.none' : 'pages.empty') }}</p>

    <!-- Read it beside the shelf -->
    <SharedSidePage v-if="open" :key="open.id" :model-value="true" :title="open.title" icon="mdi-script-text-outline" color="#b98a4a" @update:model-value="v => { if (!v) openId = null }">
      <div class="pa-4">
        <h2 class="text-title-large font-weight-bold mb-2">{{ open.title }}</h2>
        <div class="d-flex flex-wrap align-center ga-2 mb-3">
          <SharedEntityLink :id="open.entity_id" pill :type="open.entity_type" :name="open.entity_name" />
          <v-spacer />
          <v-btn v-if="open.file_type !== 'pdf'" size="small" variant="text" icon="mdi-pencil" :title="$t('common.edit')" @click="edit(open)" />
          <v-btn size="small" variant="text" icon="mdi-delete-outline" :title="$t('common.delete')" @click="removing = true" />
        </div>
        <SharedEntityDocumentsView :documents="[open]" :entity-id="open.entity_id" single empty-message="" class="mx-n4" />
      </div>
    </SharedSidePage>

    <v-dialog v-model="editing" max-width="720" scrollable>
      <v-card :title="$t(form.id ? 'pages.edit' : 'pages.add')">
        <v-card-text class="d-flex flex-column ga-4">
          <v-text-field v-model="form.title" class="flex-grow-0" :label="$t('pages.name')" :hint="$t('pages.nameHint')" persistent-hint variant="outlined" density="comfortable" autofocus maxlength="200" />
          <v-autocomplete v-if="!form.id" v-model="form.entity_id" class="flex-grow-0" :items="story.entities" item-title="name" item-value="id" :label="$t('pages.on')" :hint="$t('pages.onHint')" persistent-hint variant="outlined" density="comfortable" />
          <v-textarea v-model="form.content" :label="$t('pages.words')" variant="outlined" auto-grow rows="9" hide-details />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="editing = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :disabled="!form.title.trim() || !form.entity_id" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <UiDeleteConfirmDialog v-if="open" v-model="removing" :title="$t('pages.remove')" :message="$t('pages.removeAsk', { name: open.title })" @confirm="remove" @cancel="removing = false" />
  </v-container>
</template>

<script setup lang="ts">
import { toPreviewType } from '~/stores/entityTabs'
import { kindColor } from '~/utils/entityColors'
import type { LibraryPage } from '~~/types/player-board'

/** Every letter, book page and paper. Each still lives on its person, place or item; this is the shelf with all of them. */
const campaign = useCampaignStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const route = useRoute()
const { t } = useI18n()
const { nameOf } = useEntityNames()

const pages = ref<LibraryPage[]>([])
const loaded = ref(false)
async function load() {
  const campaignId = campaign.activeCampaignIdNumber
  if (!campaignId) return
  story.load(campaignId)
  // A champion's written sheet has its own place on their page
  pages.value = (await $fetch<LibraryPage[]>('/api/player-board/library' as string, { query: { campaignId } }).catch(() => [])).filter(p => p.document_type !== 'character_sheet')
  loaded.value = true
}
const { version } = useLiveRefresh()
watch([() => campaign.activeCampaignIdNumber, version], load, { immediate: import.meta.client })

const ICONS: Record<string, string> = { npc: 'mdi-account', player: 'mdi-account-star', location: 'mdi-map-marker', item: 'mdi-sword', faction: 'mdi-shield', lore: 'mdi-book-open-variant', quest: 'mdi-script-text' }
const bar = useGrowingList({
  key: 'library',
  own: true,
  items: () => pages.value,
  name: p => p.title,
  words: p => `${p.entity_name} ${p.content}`,
  made: p => p.updated_at,
  kinds: (p) => {
    const kind = toPreviewType(p.entity_type) ?? 'lore'
    return [
      { key: kind, label: t(`entityTabs.types.${kind}`), icon: ICONS[kind] ?? 'mdi-file-document', color: kindColor(kind) },
      p.shown_at ? { key: 'seen', label: t('pages.seen'), icon: 'mdi-eye-check', color: '#3fa777' } : { key: 'unseen', label: t('pages.unseen'), icon: 'mdi-eye-off', color: '#8b98a5' },
    ]
  },
  long: 1,
})
const peek = (p: LibraryPage) => p.content.slice(0, 500).replace(/\{\{(\w+):(\d+)\}\}/g, (_m, type, id) => nameOf(type, Number(id)) ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_#>`~|]+/g, '').replace(/\s+/g, ' ').trim()

const openId = ref<number | null>(null)
const open = computed(() => pages.value.find(p => p.id === openId.value) ?? null)
watch(() => route.query.page, id => id && (openId.value = Number(id)), { immediate: true })

const editing = ref(false)
const saving = ref(false)
const form = reactive({ id: null as number | null, title: '', content: '', entity_id: null as number | null })
function edit(p: LibraryPage | null) {
  Object.assign(form, { id: p?.id ?? null, title: p?.title ?? '', content: p?.content ?? '', entity_id: p?.entity_id ?? null })
  editing.value = true
}
async function run(action: () => Promise<unknown>) {
  try {
    await action()
    await load()
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
  }
}
async function save() {
  saving.value = true
  await run(async () => {
    const at = `/api/entities/${form.entity_id}/documents`
    const words = { title: form.title.trim(), content: form.content }
    const saved = await $fetch<{ id: number }>((form.id ? `${at}/${form.id}` : at) as string, { method: form.id ? 'PATCH' : 'POST', body: form.id ? words : { ...words, date: new Date().toISOString().slice(0, 10) } })
    editing.value = false
    openId.value = saved.id
  })
  saving.value = false
}
const removing = ref(false)
const remove = () => run(async () => {
  removing.value = false
  await $fetch(`/api/entities/${open.value!.entity_id}/documents/${open.value!.id}` as string, { method: 'DELETE' })
  openId.value = null
})
</script>

<style>
@font-face {
  font-family: 'Handwriting';
  font-display: swap;
  src: url('/fonts/handwriting.woff2') format('woff2');
}
</style>

<style scoped>
.shelf {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 16px;
}
.leaf {
  display: grid;
  gap: 8px;
  align-content: start;
  text-align: left;
  cursor: pointer;
}
.leaf__paper {
  display: block;
  height: 150px;
  padding: 16px 18px 0;
  overflow: hidden;
  font: 17px/1.32 'Handwriting', cursive;
  color: #2c1a0c;
  background: radial-gradient(circle at 86% 10%, rgba(112, 70, 22, 0.2), transparent 30%), radial-gradient(circle at 8% 84%, rgba(112, 70, 22, 0.24), transparent 34%), #e6d2a6;
  border-radius: 5px;
  box-shadow: inset 0 0 26px rgba(98, 58, 16, 0.4), inset 0 -22px 20px -8px #dcc493;
  transition: transform 0.15s;
}
.leaf:hover .leaf__paper {
  transform: translateY(-2px);
}
.leaf--on .leaf__paper,
.leaf:focus-visible .leaf__paper {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.leaf__foot {
  display: flex;
  gap: 10px;
  align-items: center;
}
.leaf__foot img,
.row img {
  width: 34px;
  height: 34px;
  object-fit: cover;
  object-position: 50% 15%;
  border-radius: 8px;
}
.leaf__name {
  display: grid;
  flex: 1;
  min-width: 0;
  font-size: 14.5px;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.leaf__name small,
.row small {
  font-size: 13px;
  opacity: 0.75;
}
.rows {
  display: grid;
  gap: 2px;
}
.row {
  display: flex;
  gap: 12px;
  align-items: center;
  min-height: 46px;
  padding: 5px 10px;
  text-align: left;
  cursor: pointer;
  border-radius: 10px;
}
.row:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.row--on {
  background: rgba(var(--v-theme-primary), 0.16);
}
</style>
