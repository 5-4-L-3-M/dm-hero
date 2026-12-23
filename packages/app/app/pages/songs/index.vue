<template>
  <v-container fluid>
    <UiPageHeader :title="$t('nav.songs')" icon="mdi-guitar-acoustic" :count="world.songs.length">
      <v-text-field v-model="search" :placeholder="$t('common.search')" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details clearable />
      <template #actions>
        <v-btn color="primary" prepend-icon="mdi-plus" @click="edit(null)">{{ $t('songs.add') }}</v-btn>
      </template>
    </UiPageHeader>

    <div class="book">
      <!-- The list, with where each one is heard -->
      <div v-if="shown.length" class="list">
        <button v-for="s in shown" :key="s.id" type="button" class="bare song" :class="{ 'song--on': s.id === open?.id }" :aria-pressed="s.id === open?.id" @click="router.replace({ query: { song: s.id } })">
          <v-icon size="20">mdi-music-note</v-icon>
          <span class="min-w-0"><strong>{{ s.title }}</strong><small>{{ linked(s).map(e => e.name).join(', ') }}</small></span>
        </button>
      </div>

      <article v-if="open" :key="open.id" class="sheet">
        <header class="sheet__head">
          <h2>{{ open.title }}</h2>
          <v-btn v-if="open.link" size="small" variant="tonal" prepend-icon="mdi-play" :href="open.link" target="_blank" rel="noopener">{{ $t('songs.listen') }}</v-btn>
          <v-btn v-if="hasChords" size="small" :variant="chords ? 'tonal' : 'text'" prepend-icon="mdi-guitar-pick" :aria-pressed="chords" @click="chords = !chords">{{ $t('songs.chords') }}</v-btn>
          <v-spacer />
          <v-btn icon="mdi-pencil" size="small" variant="text" :aria-label="$t('songs.edit')" @click="edit(open)" />
          <v-btn icon="mdi-delete-outline" size="small" variant="text" :aria-label="$t('songs.remove')" @click="removing = true" />
        </header>
        <div v-if="linked(open).length" class="sheet__links">
          <SharedFact v-for="e in linked(open)" :key="e.id"><SharedEntityIcon :type="e.type" size="15" /><SharedEntityLink :id="e.id" :type="e.type" :name="e.name" /></SharedFact>
        </div>
        <div class="words" :class="{ 'words--chords': chords && hasChords }">
          <div v-for="(l, i) in lines" :key="i" class="words__line" :class="{ 'words__line--sung': l.some(p => p.chord) }">
            <span v-for="(p, n) in l" :key="n" class="words__bit"><b v-if="p.chord && chords">{{ p.chord }}</b>{{ p.text }}</span>
          </div>
          <span v-if="!open.words.trim()" class="text-medium-emphasis">{{ $t('songs.noWords') }}</span>
        </div>
      </article>
    </div>
    <p v-if="world.loaded && !world.songs.length" class="text-center text-medium-emphasis py-12">{{ $t('songs.empty') }}</p>

    <v-dialog v-model="editing" max-width="720" scrollable>
      <v-card :title="form.id ? $t('songs.edit') : $t('songs.add')">
        <v-card-text class="d-flex flex-column ga-3">
          <v-text-field v-model="form.title" :label="$t('songs.title')" variant="outlined" density="comfortable" hide-details autofocus maxlength="200" />
          <v-textarea v-model="form.words" :label="$t('songs.words')" :hint="$t('songs.wordsHint')" persistent-hint variant="outlined" auto-grow rows="8" maxlength="20000" />
          <v-autocomplete v-model="form.entity_ids" :items="story.entities" item-title="name" item-value="id" :label="$t('songs.linked')" variant="outlined" density="comfortable" hide-details multiple chips closable-chips />
          <v-text-field v-model="form.link" :label="$t('songs.link')" :rules="[v => !v || !!cleanLink(v) || 'https://…']" variant="outlined" density="comfortable" hide-details="auto" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="editing = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :disabled="!form.title.trim() || (!!form.link && !cleanLink(form.link))" @click="save">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <UiDeleteConfirmDialog v-if="open" v-model="removing" :title="$t('songs.remove')" :message="$t('songs.removeAsk')" @confirm="remove" @cancel="removing = false" />
  </v-container>
</template>

<script setup lang="ts">
import { cleanLink, type Song } from '~~/types/champions'
import { chordLines } from '~~/types/songs'

/** Songs of the world: words with chords over them, a recording, and who sings it where */
const route = useRoute()
const router = useRouter()
const world = useWorldStore()
const story = useStoryBoardStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
onMounted(() => watch(() => campaign.activeCampaignIdNumber, (id) => {
  world.load(id)
  story.load(id)
}, { immediate: true }))

const search = ref<string | null>('')
const linked = (s: Song) => story.entities.filter(e => s.entity_ids.includes(e.id))
const shown = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase()
  return q ? world.songs.filter(s => `${s.title} ${s.words} ${linked(s).map(e => e.name).join(' ')}`.toLowerCase().includes(q)) : world.songs
})
const open = computed(() => shown.value.find(s => s.id === Number(route.query.song)) ?? shown.value[0] ?? null)
const lines = computed(() => chordLines(open.value?.words ?? ''))
const hasChords = computed(() => lines.value.some(l => l.some(p => p.chord)))
const chords = ref(true)

const editing = ref(false)
const removing = ref(false)
const form = ref({ id: 0, title: '', words: '', link: '', entity_ids: [] as number[] })
function edit(s: Song | null) {
  form.value = { id: s?.id ?? 0, title: s?.title ?? '', words: s?.words ?? '', link: s?.link ?? '', entity_ids: [...(s?.entity_ids ?? [])] }
  editing.value = true
}
async function save() {
  const { id, ...song } = form.value
  try {
    const saved = id ? (await world.change('songs', id, song), id) : await world.add('songs', song)
    editing.value = false
    router.replace({ query: { song: saved } })
  }
  catch {
    snackbar.error(t('champions.saveFailed'))
  }
}
async function remove() {
  const id = open.value?.id
  removing.value = false
  if (id) await world.remove('songs', id)
}
</script>

<style scoped>
.book {
  display: flex;
  align-items: flex-start;
  gap: 18px;
}
.list {
  display: flex;
  flex-direction: column;
  flex: 0 0 270px;
  gap: 4px;
}
.song {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  text-align: left;
  border-radius: 10px;
  cursor: pointer;
}
.song .v-icon {
  color: rgb(var(--v-theme-primary));
}
.song:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.song--on {
  background: rgba(var(--v-theme-primary), 0.18);
}
.song small {
  display: block;
  opacity: 0.65;
}
.min-w-0 {
  min-width: 0;
}
.sheet {
  flex: 1;
  min-width: 0;
  max-width: 820px;
  padding: 16px 22px 24px;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
  border-top: 3px solid rgb(var(--v-theme-primary));
}
.sheet__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.sheet__links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.words {
  margin-top: 16px;
  font-size: 17px;
  line-height: 1.6;
}
.words__line {
  min-height: 1.6em;
  white-space: pre-wrap;
}
.words--chords .words__line--sung {
  padding-top: 1.25em;
}
.words__bit {
  position: relative;
}
.words__bit b {
  position: absolute;
  left: 0;
  bottom: 1.2em;
  font-size: 14px;
  line-height: 1.2;
  white-space: nowrap;
  color: rgb(var(--v-theme-primary));
}
@media (max-width: 800px) {
  .book {
    flex-direction: column;
  }
  .list {
    flex-basis: auto;
    width: 100%;
  }
}
</style>
