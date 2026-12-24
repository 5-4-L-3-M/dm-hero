<template>
  <!-- Who is at their side: click a face to bring them out or send them off -->
  <div v-if="pc" class="comps">
    <div v-for="(c, i) in pc.companions" :key="c.id" class="comp" :class="{ 'comp--out': c.out }">
      <button type="button" class="bare comp__face" :aria-pressed="c.out" :aria-label="$t(c.out ? 'companions.sendOff' : 'companions.bringOut', { name: nameOf(c) })" @click="save(`/${c.id}`, 'PATCH', { out: !c.out })">
        <img v-if="c.image_url && !gone.has(c.image_url)" :src="`/uploads/${c.image_url}`" alt="" @error="gone.add(c.image_url)" />
        <v-icon v-else size="26">mdi-paw</v-icon>
        <v-tooltip activator="parent" location="top">{{ $t(c.out ? 'companions.sendOff' : 'companions.bringOut', { name: nameOf(c) }) }}</v-tooltip>
      </button>
      <v-menu v-model="editing[c.id]" :close-on-content-click="false" location="bottom">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare comp__name" :aria-label="$t('companions.edit', { name: nameOf(c) })"><span>{{ nameOf(c) }}</span><v-icon size="13">mdi-pencil</v-icon></button>
        </template>
        <v-card width="270" border elevation="8" class="pa-3">
          <v-text-field :model-value="c.name" :label="$t('companions.name')" density="compact" variant="outlined" hide-details autofocus maxlength="80" @change="rename(c, $event)" />
          <div class="d-flex align-center mt-2">
            <v-btn icon="mdi-image-edit-outline" size="small" variant="text" :title="$t('companions.changePicture')" :aria-label="$t('companions.changePicture')" @click="pickFor(c.id)" />
            <v-btn v-if="c.entity_id" icon="mdi-open-in-app" size="small" variant="text" :title="$t('companions.openPage')" :aria-label="$t('companions.openPage')" @click="openPage(c)" />
            <v-btn icon="mdi-chevron-left" size="small" variant="text" :disabled="i === 0" :title="$t('companions.earlier')" :aria-label="$t('companions.earlier')" @click="save(`/${c.id}`, 'PATCH', { by: -1 })" />
            <v-btn icon="mdi-chevron-right" size="small" variant="text" :disabled="i === pc.companions.length - 1" :title="$t('companions.later')" :aria-label="$t('companions.later')" @click="save(`/${c.id}`, 'PATCH', { by: 1 })" />
            <v-spacer />
            <v-btn icon="mdi-delete-outline" size="small" variant="text" color="error" :title="$t('companions.remove')" :aria-label="$t('companions.remove')" @click="save(`/${c.id}`, 'DELETE')" />
          </div>
        </v-card>
      </v-menu>
    </div>

    <v-menu v-model="adding" :close-on-content-click="false" location="bottom">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare comp comp__add" :aria-label="$t('companions.add')">
          <span class="comp__face"><v-icon size="24">mdi-plus</v-icon></span>
          <span class="comp__name">{{ $t('companions.addShort') }}</span>
        </button>
      </template>
      <v-card width="350" border elevation="8" class="pa-3">
        <v-btn block variant="tonal" color="primary" prepend-icon="mdi-image-plus" :loading="uploading" @click="pickFor(null)">{{ $t('companions.upload') }}</v-btn>
        <v-text-field v-model="search" :placeholder="$t('companions.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details clearable class="my-3" />
        <div class="picks">
          <button v-for="f in found" :key="f.key" type="button" class="bare pick" @click="add(f)">
            <span class="comp__face"><img v-if="f.image" :src="`/uploads/${f.image}`" alt="" loading="lazy" /><v-icon v-else size="24">mdi-account</v-icon></span>
            <span class="pick__name">{{ f.name }}</span>
          </button>
          <span v-if="!found.length" class="picks__none">{{ $t('companions.none') }}</span>
        </div>
      </v-card>
    </v-menu>
    <input ref="files" type="file" accept="image/*" hidden @change="picked" />
  </div>
</template>

<script setup lang="ts">
import type { Companion } from '~~/types/companion'

/** Companions, pets and summons of one champion. What's lit is on the party bar and on stream. */
const props = defineProps<{ id: number }>()
interface Found { key: string, kind: string, name: string, image: string | null, card: { entity_id?: number, image?: string } }
const party = usePartyStore()
const campaign = useCampaignStore()
const tabs = useEntityTabsStore()
const snackbar = useSnackbarStore()
const upload = useUploadPicture()
const { t } = useI18n()
const pc = computed(() => party.byId(props.id))
/** Pictures whose file isn't there any more */
const gone = reactive(new Set<string>())
const nameOf = (c: Companion) => c.name || t('companions.unnamed')
const editing = ref<Record<number, boolean>>({})
const adding = ref(false)

async function save(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: Record<string, unknown>) {
  const saved = await party.changeCompanion(path, method, body)
  if (!saved) snackbar.error(t('party.saveFailed'))
  return saved
}
function rename(c: Companion, e: Event) {
  const name = (e.target as HTMLInputElement).value.trim()
  if (name !== c.name) save(`/${c.id}`, 'PATCH', { name: name || null })
}
function openPage(c: Companion) {
  editing.value[c.id] = false
  if (c.entity_id) tabs.open('npc', c.entity_id, c.name)
}

// Adding: anyone in the campaign, any picture in it, or a new picture
const search = ref<string | null>('')
const found = ref<Found[]>([])
let asked = 0
async function look() {
  const mine = ++asked
  const ask = (kind: string) => $fetch<Found[]>('/api/player-board/find' as string, { query: { campaignId: campaign.activeCampaignIdNumber, kind, q: search.value || undefined } }).catch(() => [])
  const [people, pictures] = await Promise.all([ask('person'), search.value ? ask('picture') : []])
  if (mine !== asked) return
  const champions = new Set(party.party.map(p => p.id))
  found.value = [...people.filter(f => !champions.has(f.card.entity_id!)), ...pictures].slice(0, 24)
}
let wait: ReturnType<typeof setTimeout> | undefined
watch([adding, search], ([on], [before]) => {
  clearTimeout(wait)
  if (on) wait = setTimeout(look, before ? 150 : 0)
})
onBeforeUnmount(() => clearTimeout(wait))
async function add(f: Found) {
  const body = f.card.entity_id ? { entity_id: f.card.entity_id } : { image: f.card.image, name: f.name || undefined }
  if (await save('', 'POST', { player_id: props.id, ...body })) {
    adding.value = false
    search.value = ''
  }
}

const files = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
let target: number | null = null
function pickFor(id: number | null) {
  target = id
  files.value?.click()
}
async function picked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const id = target
  uploading.value = true
  const image = await upload(file)
  uploading.value = false
  if (!image) return
  if (id) return save(`/${id}`, 'PATCH', { image })
  const made = await save('', 'POST', { player_id: props.id, image })
  if (!made) return
  adding.value = false
  // A new picture has no name yet
  if (typeof made === 'object') editing.value[made.id] = true
}
</script>

<style scoped>
.comps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.comp {
  display: grid;
  width: 68px;
  align-content: start;
  justify-items: center;
  gap: 3px;
}
.comp__face {
  display: grid;
  width: 52px;
  height: 52px;
  overflow: hidden;
  color: rgba(var(--v-theme-on-surface), 0.7);
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgba(var(--v-theme-on-surface), 0.2);
  place-items: center;
  transition: box-shadow 0.2s, transform 0.15s;
}
.comp__face img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.comp:not(.comp--out) > .comp__face img {
  opacity: 0.4;
  filter: grayscale(1);
}
.comp--out > .comp__face {
  box-shadow: 0 0 0 3px rgb(var(--v-theme-success));
}
.comp__face:hover,
.pick:hover .comp__face {
  transform: scale(1.06);
}
.comp__face:focus-visible,
.comp__name:focus-visible,
.pick:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.comp__name,
.pick__name {
  max-width: 100%;
  font-size: 12px;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: anywhere;
}
.comp__name {
  cursor: pointer;
  border-radius: 4px;
}
.comp__name .v-icon {
  margin-left: 2px;
  opacity: 0.55;
}
.comp__add .comp__face {
  background: none;
  box-shadow: none;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.35);
}
.picks {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px 6px;
  max-height: 264px;
  padding: 4px 2px;
  overflow-y: auto;
}
.pick {
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 4px;
  cursor: pointer;
  border-radius: 8px;
}
.picks__none {
  grid-column: 1 / -1;
  opacity: 0.75;
}
</style>
