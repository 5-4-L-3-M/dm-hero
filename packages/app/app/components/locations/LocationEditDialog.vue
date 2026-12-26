<template>
  <v-dialog v-model="internalShow" max-width="1060" persistent>
    <v-card v-if="loading" class="d-flex justify-center align-center" min-height="300">
      <v-progress-circular indeterminate color="primary" size="64" />
    </v-card>
    <EditShell
      v-else
      v-model:tab="activeTab"
      v-model:name="form.name"
      :name-placeholder="$t('locations.name')"
      :sections="location ? sections : undefined"
      :pin-id="location?.id"
      @close="close"
    >
      <template v-if="location" #picture>
        <EditStill :image="location.image_url" icon="mdi-map-marker" @click="activeTab = 'images'" />
      </template>

      <v-tabs-window v-model="activeTab" :touch="false">
        <!-- Details Tab -->
        <v-tabs-window-item value="details">
          <div class="edit-first">
            <SharedTextArea v-model="form.description" :label="$t('locations.description')" variant="outlined" rows="4" auto-grow hide-details class="edit-wide" />
          </div>
          <EditSection icon="mdi-map-marker" color="#4fb286" :title="$t('edit.aboutPlace')">
            <EditEntityPick v-model="form.parentLocationId" :items="availableParentLocations" :label="$t('locations.parentLocation')" icon="mdi-map-marker-radius-outline" color="#4fb286" />
            <v-combobox v-model="form.metadata.type" :label="$t('locations.type')" :items="locationTypes" item-title="title" item-value="value" variant="outlined" density="comfortable" clearable hide-details />
            <v-text-field v-model="form.metadata.region" :label="$t('locations.region')" variant="outlined" density="comfortable" hide-details />
          </EditSection>
          <EditSection icon="mdi-dots-horizontal-circle-outline" :title="$t('edit.rest')" class="edit-rest">
            <EditFold icon="mdi-lock-outline" color="#9b7fd4" :title="$t('edit.myNotes')" :peek="form.metadata.notes || $t('edit.none')">
              <SharedTextArea v-model="form.metadata.notes" :label="$t('locations.notes')" variant="outlined" rows="3" auto-grow hide-details class="edit-wide" />
            </EditFold>
          </EditSection>
        </v-tabs-window-item>

        <template v-if="location">
          <!-- Images Tab -->
          <v-tabs-window-item value="images">
            <EntityImageGallery
              v-if="location"
              :entity-id="location.id"
              entity-type="Location"
              :entity-name="form.name"
              :entity-description="form.description || undefined"
              :generate-disabled="hasUnsavedImageChanges"
              :generate-disabled-reason="hasUnsavedImageChanges ? $t('common.saveChangesFirst') : ''"
              @images-updated="onImagesUpdated"
              @generating="generatingImage = $event"
            />
          </v-tabs-window-item>

          <!-- Documents Tab -->
          <v-tabs-window-item value="documents">
            <EntityDocuments
              v-if="location"
              :entity-id="location.id"
              entity-type="Location"
              @changed="loadCounts(location!.id)"
            />
          </v-tabs-window-item>

          <!-- NPCs Tab -->
          <v-tabs-window-item value="npcs">
            <EntityNpcsTab
              :linked-npcs="linkedNpcs"
              :available-npcs="availableNpcs"
              :show-avatar="true"
              @add="addNpcRelation"
              @remove="removeNpcRelation"
            />
          </v-tabs-window-item>

          <!-- Items Tab -->
          <v-tabs-window-item value="items">
            <EntityItemsTab
              :linked-items="linkedItems"
              :available-items="availableItems"
              :show-avatar="true"
              :show-relation-type="true"
              :relation-type-suggestions="itemRelationTypeSuggestions"
              @add="addItemRelation"
              @remove="removeItemRelation"
            />
          </v-tabs-window-item>

          <!-- Lore Tab -->
          <v-tabs-window-item value="lore">
            <EntityLoreTab
              :linked-lore="linkedLore"
              :available-lore="availableLore"
              @add="addLoreRelation"
              @remove="removeLoreRelation"
            />
          </v-tabs-window-item>

          <!-- Players Tab -->
          <v-tabs-window-item value="players">
            <EntityPlayersTab
              v-if="location"
              :entity-id="location.id"
              :relation-types="NPC_LOCATION_RELATION_TYPES"
              i18n-prefix="npcs.relationTypes"
              @changed="loadCounts(location!.id)"
            />
          </v-tabs-window-item>

          <!-- Shop Tab -->
          <v-tabs-window-item v-if="isShop" value="shop">
            <LocationShopTab v-if="location && activeTab === 'shop'" :location-id="location.id" />
          </v-tabs-window-item>

          <!-- Factions Tab -->
          <v-tabs-window-item value="factions">
            <EntityFactionsTab
              v-if="location"
              :entity-id="location.id"
              :relation-types="FACTION_LOCATION_TYPES"
              i18n-prefix="factions.locationTypes"
              @changed="loadCounts(location!.id)"
            />
          </v-tabs-window-item>
        </template>
      </v-tabs-window>

      <template #footer>
        <v-spacer />
        <v-btn variant="text" :disabled="saving || generatingImage" @click="close">
          {{ $t('common.cancel') }}
        </v-btn>
        <!-- Save button with wrapper for tooltip on disabled state -->
        <div class="d-inline-block">
          <v-btn color="primary" variant="flat" :disabled="!form.name || generatingImage || hasDirtyTabs" :loading="saving" @click="save">
            {{ location ? $t('common.save') : $t('common.create') }}
          </v-btn>
          <v-tooltip v-if="hasDirtyTabs" activator="parent" location="top">
            {{ $t('common.unsavedTabChanges', { tabs: dirtyTabLabels.join(', ') }) }}
          </v-tooltip>
        </div>
      </template>
    </EditShell>
  </v-dialog>
</template>

<script setup lang="ts">
import LocationShopTab from '~/components/locations/LocationShopTab.vue'
import { isShopLocationType } from '~~/types/shop'
import EntityDocuments from '~/components/shared/EntityDocuments.vue'
import EntityImageGallery from '~/components/shared/EntityImageGallery.vue'
import EntityPlayersTab from '~/components/shared/EntityPlayersTab.vue'
import EntityNpcsTab from '~/components/shared/EntityNpcsTab.vue'
import EntityItemsTab from '~/components/shared/EntityItemsTab.vue'
import EntityLoreTab from '~/components/shared/EntityLoreTab.vue'
import EntityFactionsTab from '~/components/shared/EntityFactionsTab.vue'
import { LOCATION_TYPES, LOCATION_ITEM_RELATION_TYPES } from '~~/types/location'
import { NPC_LOCATION_RELATION_TYPES } from '~~/types/npc'
import { FACTION_LOCATION_TYPES } from '~~/types/faction'
import { useDialogDirtyStateProvider } from '~/composables/useDialogDirtyState'

interface Location {
  id: number
  name: string
  description: string | null
  image_url?: string | null
  parent_entity_id?: number | null
  metadata: {
    type?: string
    region?: string
    notes?: string
  } | null
  created_at: string
  updated_at: string
}

interface LinkedNpc {
  id: number // This is the relation_id from API
  entity_id: number // The actual NPC entity ID
  name: string
  description: string | null
  image_url: string | null
}

interface LinkedItem {
  id: number // relation_id
  entity_id: number
  name: string
  description: string | null
  image_url: string | null
  relation_type?: string
  direction?: 'outgoing' | 'incoming'
}

interface LinkedLore {
  id: number // relation_id
  entity_id: number
  name: string
  description: string | null
  image_url: string | null
}

// Props & Emits
const props = defineProps<{
  show: boolean
  locationId?: number | null
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  'saved': [location: Location]
  'created': [location: Location]
}>()

const { t } = useI18n()
const entitiesStore = useEntitiesStore()
const campaignStore = useCampaignStore()

// Dirty state management for tabs
const { hasDirtyTabs, dirtyTabLabels } = useDialogDirtyStateProvider()

// Internal state
const internalShow = computed({
  get: () => props.show,
  set: value => emit('update:show', value),
})

const loading = ref(false)
const saving = ref(false)
const generatingImage = ref(false)
const activeTab = ref('details')
const location = ref<Location | null>(null)
const hasStock = useHasStock(() => location.value?.id)
const isShop = computed(() => hasStock.value || isShopLocationType(form.value.metadata.type || location.value?.metadata?.type))

// Form state
const form = ref({
  name: '',
  description: '',
  parentLocationId: null as number | null,
  metadata: {
    type: '',
    region: '',
    notes: '',
  },
})

// Counts for tab badges
const counts = ref({
  images: 0,
  documents: 0,
  npcs: 0,
  items: 0,
  lore: 0,
  players: 0,
  factions: 0,
})

// Linked entities
const linkedNpcs = ref<LinkedNpc[]>([])
const linkedItems = ref<LinkedItem[]>([])
const linkedLore = ref<LinkedLore[]>([])

// Available entities for dropdowns (from store, sorted alphabetically)
// Use entity_id to filter out already linked entities
const availableNpcs = computed(() => {
  const linkedEntityIds = new Set(linkedNpcs.value.map(n => n.entity_id))
  return (entitiesStore.npcs || [])
    .filter(npc => !linkedEntityIds.has(npc.id))
    .map(npc => ({ id: npc.id, name: npc.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
})

const availableItems = computed(() => {
  const linkedEntityIds = new Set(linkedItems.value.map(i => i.entity_id))
  return (entitiesStore.items || [])
    .filter(item => !linkedEntityIds.has(item.id))
    .map(item => ({ id: item.id, name: item.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
})

const availableLore = computed(() => {
  const linkedEntityIds = new Set(linkedLore.value.map(l => l.entity_id))
  return (entitiesStore.lore || [])
    .filter(lore => !linkedEntityIds.has(lore.id))
    .map(lore => ({ id: lore.id, name: lore.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
})

const availableParentLocations = computed(() => {
  if (!entitiesStore.locations) return []
  // Exclude current location to prevent circular reference
  const filtered = location.value
    ? entitiesStore.locations.filter(loc => loc.id !== location.value?.id)
    : entitiesStore.locations
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name))
})

// Item relation type suggestions from TypeScript types
const itemRelationTypeSuggestions = computed(() =>
  LOCATION_ITEM_RELATION_TYPES.map(type => ({
    value: type,
    title: t(`locations.itemRelationTypes.${type}`),
  })).sort((a, b) => a.title.localeCompare(b.title)),
)

const locationTypes = computed(() =>
  LOCATION_TYPES.map(type => ({
    value: type,
    title: t(`locations.types.${type}`, type),
  })).sort((a, b) => a.title.localeCompare(b.title)),
)

// Snapshot of original values for image-critical fields
const originalImageData = ref({
  name: '',
  description: '',
  type: '',
  region: '',
})

// Check if image-critical fields have unsaved changes
const hasUnsavedImageChanges = computed(() => {
  const currentType = getComboboxValue(
    form.value.metadata.type as string | { value: string, title: string } | undefined,
  )
  return (
    form.value.name !== originalImageData.value.name
    || form.value.description !== originalImageData.value.description
    || currentType !== originalImageData.value.type
    || form.value.metadata.region !== originalImageData.value.region
  )
})

// Watch for dialog open - watch both show AND locationId together
watch(
  () => [props.show, props.locationId] as const,
  async ([show, locationId]) => {
    if (show) {
      await loadData(locationId)
    }
  },
  { immediate: true },
)

// ============================================================================
// Data Loading
// ============================================================================
async function loadData(locationId: number | null | undefined) {
  loading.value = true
  activeTab.value = 'details'

  try {
    // Load store data for dropdowns
    await loadStoreData()

    if (locationId) {
      // Edit mode: load location and relations
      await loadLocation(locationId)
      await loadRelations(locationId)
      await loadCounts(locationId)
    }
    else {
      // Create mode: reset form
      resetForm()
    }
  }
  finally {
    loading.value = false
  }
}

async function loadStoreData() {
  const campaignId = campaignStore.activeCampaignId
  if (!campaignId) return

  await Promise.all([
    entitiesStore.fetchLocations(campaignId),
    entitiesStore.fetchNPCs(campaignId),
    entitiesStore.fetchItems(campaignId),
    entitiesStore.fetchLore(campaignId),
    entitiesStore.fetchPlayers(campaignId),
  ])
}

async function loadLocation(locationId: number) {
  try {
    const data = await $fetch<Location>(`/api/locations/${locationId}`)
    location.value = data

    // Find the matching location type object for the combobox
    // This ensures the translated title is displayed, not the raw key
    const typeKey = data.metadata?.type || ''
    const typeObject = typeKey ? locationTypes.value.find(lt => lt.value === typeKey) : undefined

    form.value = {
      name: data.name,
      description: data.description || '',
      parentLocationId: data.parent_entity_id || null,
      metadata: {
        type: (typeObject || typeKey) as string,
        region: data.metadata?.region || '',
        notes: data.metadata?.notes || '',
      },
    }

    // Save snapshot of image-critical fields (must match form defaults!)
    originalImageData.value = {
      name: data.name,
      description: data.description || '',
      type: typeKey || '',
      region: data.metadata?.region || '',
    }
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to load location:', e)
  }
}

async function loadCounts(locationId: number) {
  try {
    const data = await $fetch<{
      npcs: number
      items: number
      lore: number
      players: number
      factions: number
      documents: number
      images: number
    }>(`/api/locations/${locationId}/counts`)
    counts.value = data
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to load counts:', e)
  }
}

// Handle images-updated event from EntityImageGallery (e.g., when primary image is changed)
async function onImagesUpdated() {
  if (!location.value) return
  await loadLocation(location.value.id)
  await loadCounts(location.value.id)
}

interface ApiRelatedEntity {
  id: number // relation_id
  from_entity_id: number
  to_entity_id: number
  name: string
  description: string | null
  image_url: string | null
  relation_type?: string
  direction: 'outgoing' | 'incoming'
}

async function loadRelations(locationId: number) {
  try {
    const [npcsRaw, itemsRaw, loreRaw] = await Promise.all([
      $fetch<ApiRelatedEntity[]>(`/api/entities/${locationId}/related/npcs`),
      $fetch<ApiRelatedEntity[]>(`/api/entities/${locationId}/related/items`),
      $fetch<ApiRelatedEntity[]>(`/api/entities/${locationId}/related/lore`),
    ])

    // Map NPCs: determine actual entity_id based on direction
    linkedNpcs.value = npcsRaw.map(npc => ({
      id: npc.id, // relation_id
      entity_id: npc.direction === 'outgoing' ? npc.to_entity_id : npc.from_entity_id,
      name: npc.name,
      description: npc.description,
      image_url: npc.image_url,
    }))

    // Map Items: determine actual entity_id based on direction
    linkedItems.value = itemsRaw.map(item => ({
      id: item.id, // relation_id
      entity_id: item.direction === 'outgoing' ? item.to_entity_id : item.from_entity_id,
      name: item.name,
      description: item.description,
      image_url: item.image_url,
      relation_type: item.relation_type,
    }))

    // Map Lore: determine actual entity_id based on direction
    linkedLore.value = loreRaw.map(l => ({
      id: l.id, // relation_id
      entity_id: l.direction === 'outgoing' ? l.to_entity_id : l.from_entity_id,
      name: l.name,
      description: l.description,
      image_url: l.image_url,
    }))
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to load relations:', e)
  }
}

function resetForm() {
  location.value = null
  form.value = {
    name: '',
    description: '',
    parentLocationId: null,
    metadata: {
      type: '',
      region: '',
      notes: '',
    },
  }
  linkedNpcs.value = []
  linkedItems.value = []
  linkedLore.value = []
  counts.value = {
    images: 0,
    documents: 0,
    npcs: 0,
    items: 0,
    lore: 0,
    players: 0,
    factions: 0,
  }
}

// ============================================================================
// Helper: Extract value from combobox selection (can be string or {value, title} object)
// ============================================================================
function getComboboxValue(val: string | { value: string, title: string } | undefined): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (typeof val === 'object' && 'value' in val) return val.value
  return ''
}

// ============================================================================
// Save & Close
// ============================================================================
const sections = computed(() => [
  { key: 'details', icon: 'mdi-card-text-outline', label: t('locations.details') },
  ...(isShop.value ? [{ key: 'shop', icon: 'mdi-store', label: t('shop.title') }] : []),
  { key: 'images', icon: 'mdi-image-multiple-outline', label: t('common.images'), count: counts.value.images },
  { key: 'documents', icon: 'mdi-file-document-outline', label: t('documents.title'), count: counts.value.documents },
  { key: 'npcs', icon: 'mdi-account-group-outline', label: t('npcs.title'), count: counts.value.npcs },
  { key: 'items', icon: 'mdi-treasure-chest-outline', label: t('items.title'), count: counts.value.items },
  { key: 'lore', icon: 'mdi-book-open-variant', label: t('lore.title'), count: counts.value.lore },
  { key: 'players', icon: 'mdi-account-star-outline', label: t('players.title'), count: counts.value.players },
  { key: 'factions', icon: 'mdi-shield-outline', label: t('factions.title'), count: counts.value.factions },
])

async function save() {
  if (!form.value.name) return

  saving.value = true

  try {
    const campaignId = campaignStore.activeCampaignId
    if (!campaignId) throw new Error('No active campaign')

    // Extract actual values from combobox selections
    const metadata = {
      ...form.value.metadata,
      type: getComboboxValue(form.value.metadata.type as string | { value: string, title: string } | undefined),
    }

    if (location.value) {
      // Update existing location
      const updated = await $fetch<Location>(`/api/locations/${location.value.id}`, {
        method: 'PATCH',
        body: {
          name: form.value.name,
          description: form.value.description || null,
          metadata,
          parentLocationId: form.value.parentLocationId,
        },
      })

      // Update store
      const index = entitiesStore.locations?.findIndex(l => l.id === location.value!.id)
      if (index !== undefined && index !== -1 && entitiesStore.locations) {
        entitiesStore.locations[index] = { ...entitiesStore.locations[index], ...updated }
      }

      emit('saved', updated)
    }
    else {
      // Create new location
      const created = await $fetch<Location>('/api/locations', {
        method: 'POST',
        body: {
          name: form.value.name,
          description: form.value.description || null,
          metadata,
          campaignId,
          parentLocationId: form.value.parentLocationId,
        },
      })

      // Add to store
      entitiesStore.locations?.push(created)

      emit('created', created)
    }

    close()
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to save:', e)
  }
  finally {
    saving.value = false
  }
}

function close() {
  internalShow.value = false
}

// ============================================================================
// Relation Management
// ============================================================================
async function addNpcRelation(payload: { npcId: number }) {
  if (!location.value || !payload.npcId) return

  try {
    const createdRelation = await $fetch<{ id: number }>('/api/entity-relations', {
      method: 'POST',
      body: {
        fromEntityId: payload.npcId,
        toEntityId: location.value.id,
        relationType: 'currentlyAt',
      },
    })

    const npc = entitiesStore.npcs?.find(n => n.id === payload.npcId)
    if (npc) {
      linkedNpcs.value.push({
        id: createdRelation.id, // relation_id from API
        entity_id: npc.id, // actual NPC entity ID
        name: npc.name,
        description: npc.description,
        image_url: npc.image_url || null,
      })
    }

    await loadCounts(location.value.id)
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to add NPC relation:', e)
  }
}

async function removeNpcRelation(relationId: number) {
  // The EntityNpcsTab emits the npc.id which is now the relation_id
  if (!location.value) {
    console.warn('[LocationEditDialog] removeNpcRelation: No location loaded')
    return
  }

  try {
    await $fetch(`/api/entity-relations/${relationId}`, { method: 'DELETE' })
    linkedNpcs.value = linkedNpcs.value.filter(n => n.id !== relationId)
    await loadCounts(location.value.id)
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to remove NPC relation:', e)
  }
}

async function addItemRelation(payload: { itemId: number, relationType?: string }) {
  if (!location.value || !payload.itemId) return

  try {
    await $fetch('/api/entity-relations', {
      method: 'POST',
      body: {
        fromEntityId: location.value.id,
        toEntityId: payload.itemId,
        relationType: payload.relationType || 'contains',
      },
    })

    await loadRelations(location.value.id)
    await loadCounts(location.value.id)
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to add item relation:', e)
  }
}

async function removeItemRelation(relationId: number) {
  if (!location.value) return

  try {
    await $fetch(`/api/entity-relations/${relationId}`, { method: 'DELETE' })
    await loadRelations(location.value.id)
    await loadCounts(location.value.id)
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to remove item relation:', e)
  }
}

async function addLoreRelation(loreId: number) {
  if (!location.value || !loreId) return

  try {
    const createdRelation = await $fetch<{ id: number }>('/api/entity-relations', {
      method: 'POST',
      body: {
        fromEntityId: loreId,
        toEntityId: location.value.id,
        relationType: 'bezieht sich auf',
      },
    })

    const lore = entitiesStore.lore?.find(l => l.id === loreId)
    if (lore) {
      linkedLore.value.push({
        id: createdRelation.id, // relation_id from API
        entity_id: lore.id, // actual Lore entity ID
        name: lore.name,
        description: lore.description,
        image_url: lore.image_url || null,
      })
    }

    await loadCounts(location.value.id)
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to add lore relation:', e)
  }
}

async function removeLoreRelation(relationId: number) {
  if (!location.value) return

  try {
    await $fetch(`/api/entity-relations/${relationId}`, { method: 'DELETE' })
    linkedLore.value = linkedLore.value.filter(l => l.id !== relationId)
    await loadCounts(location.value.id)
  }
  catch (e) {
    console.error('[LocationEditDialog] Failed to remove lore relation:', e)
  }
}
</script>
