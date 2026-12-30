<template>
  <v-container fluid>
    <UiPageHeader :title="$t('nav.library')" icon="mdi-script-text-outline" help="library">
      <template #actions>
        <v-btn color="primary" prepend-icon="mdi-plus" @click="edit(null)">{{ $t(kind === 'page' ? 'pages.add' : 'pages.addDoc') }}</v-btn>
      </template>
    </UiPageHeader>
    <div class="kinds" role="tablist">
      <button v-for="k in KINDS" :key="k.key" type="button" role="tab" class="bare" :class="{ on: kind === k.key }" :aria-selected="kind === k.key" @click="kind = k.key"><v-icon size="20">{{ k.icon }}</v-icon>{{ $t(k.label) }}<small>{{ of(k.key).length }}</small></button>
    </div>
    <SharedListBar :list="bar">
      <v-btn size="small" class="text-none" :variant="grouped ? 'tonal' : 'text'" :color="grouped ? 'primary' : undefined" :prepend-icon="kind === 'page' ? 'mdi-book-open-page-variant' : 'mdi-folder-outline'" :aria-pressed="grouped" @click="grouped = !grouped">{{ $t(kind === 'page' ? 'pages.byBook' : 'pages.byEntry') }}</v-btn>
    </SharedListBar>

    <div v-if="kind === 'page' && bar.view === 'grid'" class="shelf">
      <button v-for="p in bar.shown" :key="p.key" type="button" class="bare leaf" :class="{ 'leaf--on': p.key === open?.key }" @click="openId = p.first.id">
        <SharedPaperPage class="leaf__paper" peek :content="p.first.content" :pages="p.docs.length" />
        <span class="leaf__foot">
          <img v-if="p.first.entity_image" :src="`/uploads/${p.first.entity_image}`" alt="" loading="lazy" /><SharedEntityIcon v-else :id="p.first.entity_id" :type="p.first.entity_type" size="22" />
          <span class="leaf__name"><b>{{ p.name }}</b><small>{{ p.sub }}</small></span>
          <span v-if="p.tag" class="tag">{{ p.tag }}</span>
          <span v-if="p.seen" class="seen"><v-icon size="19">mdi-eye-check</v-icon><template v-if="p.docs.length > 1">{{ p.seen }}</template><v-tooltip activator="parent" location="top">{{ p.docs.length > 1 ? $t('pages.seenOf', { n: p.seen, all: p.docs.length }) : $t('pages.seen') }}</v-tooltip></span>
        </span>
      </button>
    </div>
    <div v-else class="rows" :class="{ 'rows--grid': bar.view === 'grid' }">
      <button v-for="p in bar.shown" :key="p.key" type="button" class="bare row" :class="{ 'row--on': p.key === open?.key }" @click="openId = p.first.id">
        <img v-if="p.first.entity_image" :src="`/uploads/${p.first.entity_image}`" alt="" loading="lazy" /><SharedEntityIcon v-else :id="p.first.entity_id" :type="p.first.entity_type" size="22" />
        <span class="leaf__name"><b>{{ p.name }}</b><small>{{ p.sub }}</small></span>
        <span v-if="p.tag" class="tag">{{ p.tag }}</span>
        <v-icon v-if="p.seen" size="19" color="success" :title="$t('pages.seen')">mdi-eye-check</v-icon>
      </button>
    </div>
    <p v-if="loaded && !bar.shown.length" class="text-center text-medium-emphasis py-12">{{ $t(tiles.length ? 'listBar.none' : kind === 'page' ? 'pages.empty' : 'pages.emptyDocs') }}</p>

    <!-- Read it beside the shelf -->
    <SharedSidePage v-if="open" :key="open.key" :model-value="true" :title="open.name" :icon="KINDS.find(k => k.key === kind)!.icon" color="#b98a4a" @update:model-value="v => { if (!v) openId = null }">
      <div class="pa-4">
        <SharedEntityLink :id="open.first.entity_id" pill :type="open.first.entity_type" :name="open.first.entity_name" />
        <SharedEntityDocumentsView v-model:open="openId" :documents="open.docs" :entity-id="open.first.entity_id" empty-message="" class="mx-n4">
          <template #tools="{ doc }">
            <v-btn v-if="doc.file_type !== 'pdf'" size="small" variant="text" icon="mdi-pencil" :title="$t('common.edit')" @click="edit(pages.find(p => p.id === doc.id)!)" />
            <v-btn size="small" variant="text" icon="mdi-delete-outline" :title="$t('common.delete')" @click="removing = pages.find(p => p.id === doc.id)!" />
          </template>
        </SharedEntityDocumentsView>
      </div>
    </SharedSidePage>

    <v-dialog v-model="editing" max-width="720" scrollable>
      <v-card :title="$t(form.id ? 'pages.edit' : form.is_page ? 'pages.add' : 'pages.addDoc')">
        <v-card-text class="d-flex flex-column ga-4">
          <v-text-field v-model="form.title" class="flex-grow-0" :label="$t('pages.name')" :hint="$t('pages.nameHint')" persistent-hint variant="outlined" density="comfortable" autofocus maxlength="200" />
          <v-autocomplete v-if="!form.id" v-model="form.entity_id" class="flex-grow-0" :items="story.entities" item-title="name" item-value="id" :label="$t('pages.on')" :hint="$t('pages.onHint')" persistent-hint variant="outlined" density="comfortable" />
          <SharedDocKindSwitch v-model="form.is_page" class="flex-grow-0" />
          <v-textarea v-model="form.content" :label="$t('pages.words')" variant="outlined" auto-grow rows="9" hide-details />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="editing = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :disabled="!form.title.trim() || !form.entity_id" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <UiDeleteConfirmDialog v-if="removing" :model-value="true" :title="$t('pages.remove')" :message="$t('pages.removeAsk', { name: removing.title })" @update:model-value="v => { if (!v) removing = null }" @confirm="remove" @cancel="removing = null" />
  </v-container>
</template>

<script setup lang="ts">
import { toPreviewType } from '~/stores/entityTabs'
import { kindColor } from '~/utils/entityColors'
import { isPage, pageTitle } from '~~/types/page-words'
import type { LibraryPage } from '~~/types/player-board'

/** Every letter and book page on one shelf, and the DM's own documents on another. Each still lives on its person, place or item. */
const campaign = useCampaignStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const route = useRoute()
const { t } = useI18n()

const pages = ref<LibraryPage[]>([])
const loaded = ref(false)
async function load() {
  const campaignId = campaign.activeCampaignIdNumber
  if (!campaignId) return
  story.load(campaignId)
  pages.value = await $fetch<LibraryPage[]>('/api/player-board/library' as string, { query: { campaignId } }).catch(() => [])
  loaded.value = true
}
const { version } = useLiveRefresh()
watch([() => campaign.activeCampaignIdNumber, version], load, { immediate: import.meta.client })

type Kind = 'page' | 'doc'
const KINDS = [{ key: 'page', icon: 'mdi-script-text-outline', label: 'pages.shelf' }, { key: 'doc', icon: 'mdi-file-document-outline', label: 'pages.docs' }] as const
const kind = ref<Kind>('page')
const of = (k: Kind) => pages.value.filter(p => isPage(p) === (k === 'page'))

/** Pages of the same book stay together; one switch lays them out one by one */
const grouped = ref(true)
onMounted(() => {
  grouped.value = localStorage.getItem('dmhero.library.loose') !== '1'
  watch(grouped, on => localStorage.setItem('dmhero.library.loose', on ? '0' : '1'))
})
interface Tile { key: string, name: string, sub: string, tag: string, docs: LibraryPage[], first: LibraryPage, seen: number }
const tiles = computed<Tile[]>(() => {
  const sets = new Map<string, LibraryPage[]>()
  for (const p of of(kind.value)) {
    const key = grouped.value ? `e${p.entity_id}` : `d${p.id}`
    sets.set(key, [...(sets.get(key) ?? []), p])
  }
  return [...sets].map(([key, docs]) => {
    const first = docs[0]!
    const seen = docs.filter(d => d.shown_at).length
    if (docs.length > 1) return { key, name: first.entity_name, sub: t(kind.value === 'page' ? 'pages.count' : 'pages.countDocs', { n: docs.length }), tag: '', docs, first, seen }
    const { name, tag } = pageTitle(first.title)
    return { key, name, sub: first.entity_name, tag, docs, first, seen }
  })
})

const ICONS: Record<string, string> = { npc: 'mdi-account', player: 'mdi-account-star', location: 'mdi-map-marker', item: 'mdi-sword', faction: 'mdi-shield', lore: 'mdi-book-open-variant', quest: 'mdi-script-text' }
const bar = useGrowingList({
  key: 'library',
  own: true,
  items: () => tiles.value,
  name: p => p.name,
  words: p => `${p.first.entity_name} ${p.docs.map(d => `${d.title} ${d.content}`).join(' ')}`,
  made: p => p.docs.map(d => d.updated_at).sort().at(-1),
  kinds: (p) => {
    const of = toPreviewType(p.first.entity_type) ?? 'lore'
    return [
      { key: of, label: t(`entityTabs.types.${of}`), icon: ICONS[of] ?? 'mdi-file-document', color: kindColor(of) },
      ...(kind.value === 'doc'
        ? []
        : [
            ...(p.seen ? [{ key: 'seen', label: t('pages.seen'), icon: 'mdi-eye-check', color: '#3fa777' }] : []),
            ...(p.seen < p.docs.length ? [{ key: 'unseen', label: t('pages.unseen'), icon: 'mdi-eye-off', color: '#8b98a5' }] : []),
          ]),
    ]
  },
  long: 1,
})

const openId = ref<number | null>(null)
const open = computed(() => tiles.value.find(p => p.docs.some(d => d.id === openId.value)) ?? null)
function show(id: number) {
  const page = pages.value.find(p => p.id === id)
  if (page) kind.value = isPage(page) ? 'page' : 'doc'
  openId.value = id
}
watch([() => route.query.page, loaded], ([id]) => id && loaded.value && show(Number(id)), { immediate: true })

const editing = ref(false)
const saving = ref(false)
const form = reactive({ id: null as number | null, title: '', content: '', entity_id: null as number | null, is_page: true })
function edit(p: LibraryPage | null) {
  Object.assign(form, { id: p?.id ?? null, title: p?.title ?? '', content: p?.content ?? '', entity_id: p?.entity_id ?? null, is_page: p ? isPage(p) : kind.value === 'page' })
  editing.value = true
}
async function run(action: () => Promise<unknown>) {
  try {
    await action()
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
  }
}
async function save() {
  saving.value = true
  await run(async () => {
    const at = `/api/entities/${form.entity_id}/documents`
    const words = { title: form.title.trim(), content: form.content, is_page: form.is_page }
    const saved = await $fetch<{ id: number }>((form.id ? `${at}/${form.id}` : at) as string, { method: form.id ? 'PATCH' : 'POST', body: form.id ? words : { ...words, date: new Date().toISOString().slice(0, 10) } })
    editing.value = false
    await load()
    show(saved.id)
  })
  saving.value = false
}
const removing = ref<LibraryPage | null>(null)
const remove = () => run(async () => {
  const gone = removing.value!
  removing.value = null
  await $fetch(`/api/entities/${gone.entity_id}/documents/${gone.id}` as string, { method: 'DELETE' })
  // Still in the book: on to a page that's left
  openId.value = open.value?.docs.find(d => d.id !== gone.id)?.id ?? null
  await load()
})
</script>

<style scoped>
.kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}
.kinds button {
  display: flex;
  gap: 9px;
  align-items: center;
  padding: 8px 14px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.06);
  border-radius: 10px;
}
.kinds small {
  font-size: 13px;
  opacity: 0.7;
}
.kinds .on {
  background: rgba(var(--v-theme-primary), 0.24);
  box-shadow: inset 0 -3px 0 rgb(var(--v-theme-primary));
}
.tag {
  flex: none;
  padding: 1px 9px;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.5;
  background: rgba(var(--v-theme-warning), 0.26);
  border-radius: 99px;
}
.seen {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--v-theme-success));
}
.rows.rows--grid {
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 8px;
}
.rows--grid .row {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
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
