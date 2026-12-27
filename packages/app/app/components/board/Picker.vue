<template>
  <!-- Whose picture? Anyone and anything already in DM Hero, one's own file, or none -->
  <v-dialog v-model="open" max-width="760" scrollable>
    <v-card>
      <div class="head">
        <h2>{{ title }}</h2>
        <v-btn icon="mdi-close" variant="text" size="small" :aria-label="$t('common.close')" @click="open = false" />
      </div>
      <div class="top">
        <v-text-field v-model="search" :placeholder="$t('playerBoard.picker.search')" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details clearable autofocus class="flex-grow-1" @keydown.enter="found[0] && take(found[0])" />
        <div class="kinds">
          <button v-for="k in KINDS" :key="k.key" type="button" class="bare kind" :class="{ 'kind--on': kind === k.key }" :style="{ '--c': tone(k.color) }" :aria-pressed="kind === k.key" :aria-label="$t(`playerBoard.find.kinds.${k.key}`)" @click="kind = k.key">
            <v-icon size="20">{{ k.icon }}</v-icon><v-tooltip activator="parent" location="top">{{ $t(`playerBoard.find.kinds.${k.key}`) }}</v-tooltip>
          </button>
        </div>
      </div>
      <v-card-text class="list">
        <button type="button" class="bare tile" @click="fileInput?.click()"><span class="tile__pic tile__pic--own"><v-icon size="34">mdi-image-plus</v-icon></span>{{ $t('playerBoard.picker.own') }}</button>
        <button type="button" class="bare tile" @click="done({ entity_id: null, image: null, name: '' })"><span class="tile__pic tile__pic--own"><v-icon size="34">mdi-image-off-outline</v-icon></span>{{ $t('playerBoard.picker.none') }}</button>
        <button v-for="f in found" :key="f.key" type="button" class="bare tile" @click="take(f)">
          <span class="tile__pic"><img v-if="f.image" :src="`/uploads/${f.image}`" alt="" loading="lazy" /><v-icon v-else size="34">{{ KINDS.find(k => k.key === f.kind)?.icon ?? 'mdi-image' }}</v-icon></span>{{ f.name || f.sub }}
        </button>
      </v-card-text>
      <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden @change="own" />
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
/** entity_id = it follows that entry (its picture too); image = a picture by itself; neither = no picture */
export interface PickedPicture { entity_id: number | null, image: string | null, name: string }
type Kind = 'person' | 'place' | 'item' | 'picture'
interface Found { key: string, kind: Kind, name: string, sub: string, image: string | null, card: { entity_id?: number, image?: string } }

const props = defineProps<{ title: string, campaignId: number | null }>()
const emit = defineEmits<{ pick: [picked: PickedPicture] }>()
const open = defineModel<boolean>({ required: true })
const tone = useThemeTone()
const upload = useUploadPicture()

const KINDS: { key: Kind, icon: string, color: string }[] = [
  { key: 'person', icon: 'mdi-account', color: ENTITY_COLORS.npc },
  { key: 'place', icon: 'mdi-map-marker', color: ENTITY_COLORS.location },
  { key: 'item', icon: 'mdi-sword', color: ENTITY_COLORS.item },
  { key: 'picture', icon: 'mdi-image', color: '#7fb9d6' },
]
const search = ref<string | null>('')
const kind = ref<Kind>('person')
const found = ref<Found[]>([])
let asked = 0
async function look() {
  const mine = ++asked
  const list = await $fetch<Found[]>('/api/player-board/find' as string, { query: { campaignId: props.campaignId, q: search.value || undefined, kind: kind.value } }).catch(() => [])
  if (mine === asked) found.value = list
}
let wait: ReturnType<typeof setTimeout> | undefined
watch([search, kind], () => {
  clearTimeout(wait)
  if (open.value) wait = setTimeout(look, 150)
})
watch(open, (now) => {
  if (!now) return
  search.value = ''
  kind.value = 'person'
  look()
}, { immediate: true })
onBeforeUnmount(() => clearTimeout(wait))

function done(picked: PickedPicture) {
  open.value = false
  emit('pick', picked)
}
const take = (f: Found) => done({ entity_id: f.card.entity_id ?? null, image: f.image, name: f.name })
const fileInput = ref<HTMLInputElement | null>(null)
async function own(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const image = file && await upload(file)
  if (image) done({ entity_id: null, image, name: '' })
}
</script>

<style scoped>
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 16px 8px 24px;
}
.head h2 {
  font-size: 20px;
  font-weight: 700;
}
.top {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 0 24px 12px;
}
.top .v-text-field {
  min-width: 200px;
}
.kinds {
  display: flex;
  gap: 6px;
}
.kind {
  display: grid;
  width: 42px;
  height: 38px;
  color: var(--c);
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 9px;
  place-items: center;
}
.kind:hover {
  background: color-mix(in srgb, var(--c) 16%, transparent);
}
.kind--on,
.kind--on:hover {
  background: color-mix(in srgb, var(--c) 30%, transparent);
  box-shadow: inset 0 0 0 2px var(--c);
}
.list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 14px 12px;
  align-content: start;
  height: 460px;
  padding-top: 6px !important;
}
.tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  height: max-content;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  overflow-wrap: anywhere;
}
.tile__pic {
  display: grid;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.07);
  border-radius: 12px;
  place-items: center;
}
.tile__pic--own {
  background: none;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.28);
}
.tile__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.tile:hover .tile__pic,
.tile:focus-visible .tile__pic {
  box-shadow: 0 0 0 3px rgb(var(--v-theme-primary));
}
</style>
