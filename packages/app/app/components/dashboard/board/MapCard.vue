<template>
  <div class="map-card h-100 d-flex flex-column">
    <div class="flex-grow-1 position-relative map-card__view">
      <ClientOnly>
        <MapsMapViewer v-if="details" :key="details.id" :map="details" fit scroll-spot="dashboard" :markers="markers" :areas="details.areas" @marker-click="open" @shape="$emit('shape', { mapId: details.id, aspect: $event })" />
      </ClientOnly>
      <!-- The map's name, like a label on a real one; click it to look at another map -->
      <v-menu v-if="current" :disabled="maps.length < 2" location="top start">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare map-card__name">{{ current.name }}<v-icon v-if="maps.length > 1" size="16">mdi-menu-up</v-icon></button>
        </template>
        <v-list density="compact" max-height="320">
          <v-list-item v-for="m in maps" :key="m.id" :title="m.name" :active="m.id === current.id" @click="$emit('pick', m.id)" />
        </v-list>
      </v-menu>
      <div v-if="!maps.length" class="pa-3 text-body-medium text-medium-emphasis">{{ $t('dashboardBoards.cards.map.empty') }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { CampaignMap, MapArea, MapMarker } from '~~/types/map'
import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'

/** A live map on the dashboard: pins in their category colours, click one to open it. */
const props = defineProps<{ campaignId: number, mapId?: number | null }>()
defineEmits<{ pick: [mapId: number], shape: [shape: { mapId: number, aspect: number }] }>()
const tabs = useEntityTabsStore()
const places = usePlacesStore()

const maps = ref<CampaignMap[]>([])
const details = ref<(CampaignMap & { markers: MapMarker[], areas: MapArea[] }) | null>(null)
const current = computed(() => maps.value.find(m => m.id === props.mapId) ?? maps.value.find(m => !m.parent_map_id) ?? maps.value[0] ?? null)

async function loadMaps() {
  maps.value = await $fetch<CampaignMap[]>('/api/maps', { query: { campaignId: props.campaignId } }).catch(() => [])
  places.load(props.campaignId)
}
watch(() => props.campaignId, loadMaps, { immediate: true })
watch(current, async (m) => {
  details.value = m ? await $fetch<typeof details.value>(`/api/maps/${m.id}`).catch(() => null) : null
}, { immediate: true })

const markers = computed(() => (details.value?.markers ?? []).map((m) => {
  const cat = m.entity_type === 'Location' ? places.categoryOf(m.entity_id) : null
  return cat ? { ...m, custom_color: m.custom_color ?? cat.color, custom_icon: m.custom_icon ?? cat.icon } : m
}))
function open(m: MapMarker) {
  const type = (m.entity_type ?? '').toLowerCase()
  if (['npc', 'location', 'item', 'faction', 'lore', 'player'].includes(type)) tabs.open(type as EntityPreviewType, m.entity_id, m.entity_name ?? '')
}
</script>

<style scoped>
.map-card__view {
  min-height: 0;
}
.map-card__view :deep(> .map-viewer) {
  height: 100%;
}
/* An old map's frame, over the picture and never in the way */
.map-card__view::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 500;
  pointer-events: none;
  box-shadow: inset 0 0 0 5px color-mix(in oklab, rgb(var(--v-theme-surface)) 55%, #b98a4a), inset 0 0 0 6px rgba(0, 0, 0, 0.35), inset 0 0 38px rgba(60, 35, 5, 0.45);
}
.map-card__name {
  position: absolute;
  left: 50%;
  bottom: 14px;
  z-index: 600;
  translate: -50% 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 80%;
  padding: 3px 16px;
  border-radius: 3px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: #3b2a12;
  background: #e9d6ac;
  box-shadow: 0 0 0 1px #8a6a35, 0 2px 6px rgba(0, 0, 0, 0.4);
}
</style>
