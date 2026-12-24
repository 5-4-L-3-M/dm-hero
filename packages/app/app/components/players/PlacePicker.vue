<template>
  <v-menu v-model="open" location="bottom end" :close-on-content-click="false">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare place" :class="{ 'place--empty': !here }" :style="{ '--tile': tone(ENTITY_COLORS.location) }">
        <!-- Rooftops with a flag: where they are -->
        <svg viewBox="0 0 64 46" width="32" height="23" aria-hidden="true">
          <rect width="64" height="46" rx="8" class="place__air" />
          <path d="M0 38 Q18 31 34 36 T64 33 V38 a8 8 0 0 1 -8 8 H8 a8 8 0 0 1 -8 -8 Z" class="place__hill" />
          <path d="M13 38 V25 L22 17 L31 25 V38 Z M34 38 V20 H48 V38 Z" class="place__house" />
          <path d="M32 21 L41 11 L50 21 Z M10 26.5 L22 15.5 L34 26.5 Z M41 11 V4 L49 6.5 L41 9" class="place__roof" />
          <path d="M20 38 V31 H25 V38 M39 26 H43" class="place__door" />
        </svg>
        <span>{{ here?.name ?? $t('party.noPlace') }}</span>
        <v-tooltip v-if="!open" activator="parent" location="bottom">{{ $t('party.partyIsAt') }}: {{ [here?.name, here?.parent].filter(Boolean).join(', ') || '–' }}</v-tooltip>
      </button>
    </template>
    <v-card border elevation="8" width="320" class="pa-3">
      <div class="font-weight-bold mb-2">{{ $t('party.movedTo') }}</div>
      <v-text-field v-model="search" :placeholder="$t('party.findPlace')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details autofocus @keydown.enter.prevent="found[0] && move(found[0].id)" />
      <div class="place__list">
        <div v-if="!search && found.length" class="place__near">{{ $t('party.nearHere') }}</div>
        <button v-for="l in found" :key="l.id" type="button" class="bare place__one" :class="{ 'place__one--on': l.id === here?.id }" @click="move(l.id)">
          <v-icon size="18" :style="{ color: tone(places.categoryOf(l.id)?.color ?? ENTITY_COLORS.location) }">{{ places.categoryOf(l.id)?.icon ?? 'mdi-map-marker' }}</v-icon>
          <span>{{ l.name }}<small v-if="l.parent">{{ l.parent }}</small></span>
        </button>
        <div v-if="search && !found.length" class="text-body-small text-medium-emphasis py-2">{{ $t('party.noSuchPlace') }}</div>
      </div>
      <div v-if="here" class="d-flex flex-wrap ga-1 mt-1">
        <v-btn size="small" variant="text" prepend-icon="mdi-open-in-new" @click="look">{{ $t('party.openPlace') }}</v-btn>
        <v-btn size="small" variant="text" prepend-icon="mdi-close" @click="move(null)">{{ $t('party.clearPlace') }}</v-btn>
      </div>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
import { closeLocationIds } from '~~/types/story'
import { ENTITY_COLORS } from '~/utils/entityColors'

/** Where the party is, and moving them: places close by first, any place by typing */
const party = usePartyStore()
const story = useStoryBoardStore()
const places = usePlacesStore()
const tabs = useEntityTabsStore()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()
const open = ref(false)
const search = ref('')
const here = computed(() => party.now?.place ?? null)

watch(open, (on) => {
  if (!on) return
  search.value = ''
  story.load(campaign.activeCampaignIdNumber)
  places.load(campaign.activeCampaignIdNumber).catch(() => {})
})

const found = computed(() => {
  const byId = new Map(story.locations.map(l => [l.id, l]))
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean)
  const id = here.value?.id ?? null
  const close = closeLocationIds(id, story.locations)
  // One step out is always a likely way to go
  const up = id ? byId.get(id)?.parent_id : null
  if (up) close.add(up)
  return story.locations
    .filter(l => words.length ? words.every(w => l.name.toLowerCase().includes(w)) : close.size > 1 ? close.has(l.id) && l.id !== id : true)
    .map(l => ({ ...l, parent: l.parent_id ? byId.get(l.parent_id)?.name : '' }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 60)
})
async function move(id: number | null) {
  open.value = false
  if (!await party.changeNow({ place: id })) {
    snackbar.error(t('party.saveFailed'))
    return
  }
  // The Story Board and the lists look at the same spot
  if (story.board) story.board.settings.party_location_id = id
}
function look() {
  open.value = false
  tabs.open('location', here.value!.id, here.value!.name)
}
</script>

<style scoped>
.place {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  max-width: 190px;
  padding: 0 10px 0 5px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.15;
  text-align: left;
  cursor: pointer;
  border: 1px solid color-mix(in srgb, var(--tile) 70%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--tile) 26%, transparent);
}
.place:hover {
  background: color-mix(in srgb, var(--tile) 42%, transparent);
}
.place:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}
.place--empty {
  font-weight: 400;
  background: none;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.35);
}
.place svg {
  flex: none;
}
.place__air {
  fill: color-mix(in srgb, var(--tile) 45%, #cfe3ee);
}
.place__hill {
  fill: color-mix(in srgb, var(--tile) 80%, #2f5d3a);
}
.place__house {
  fill: #f3e6cd;
}
.place__roof {
  fill: #c9705a;
  stroke: #c9705a;
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.place__door {
  fill: none;
  stroke: #6b4a33;
  stroke-width: 2.5;
}
.place__list {
  max-height: 300px;
  margin: 8px -4px 0;
  overflow-y: auto;
}
.place__near {
  padding: 0 8px 2px;
  font-size: 12.5px;
  opacity: 0.7;
}
.place__one {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 5px 8px;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  border-radius: 7px;
}
.place__one:hover,
.place__one:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.place__one--on {
  font-weight: 700;
}
.place__one small {
  display: block;
  font-weight: 400;
  opacity: 0.65;
}
</style>
