<template>
  <div class="maps-page">
    <!-- Map Selection View (no map selected) -->
    <v-container v-if="!selectedMap">
      <UiPageHeader :title="$t('maps.title')" icon="mdi-map" color="#3fa777" :count="maps.length" help="maps">
        <template #actions>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showUploadDialog = true">
            {{ $t('maps.upload') }}
          </v-btn>
        </template>
      </UiPageHeader>

      <!-- Maps List -->
      <v-row v-if="loading">
        <v-col v-for="i in 3" :key="i" cols="12" md="4">
          <v-skeleton-loader type="card" />
        </v-col>
      </v-row>

      <SharedListBar v-if="!loading" :list="bar" no-view />
      <SharedCardGrid v-if="!loading && maps.length > 0">
        <article v-for="map in bar.shown" :key="map.id" class="map-card" role="button" tabindex="0" @click="selectMap(map)" @keydown.enter.self="selectMap(map)">
          <img :src="`/uploads/${map.image_url}`" alt="" class="map-card__pic" loading="lazy" />
          <div class="map-card__row">
            <strong class="map-card__name">{{ map.name }}</strong>
            <SharedFact v-if="map.version_name" icon="mdi-layers">{{ map.version_name }}</SharedFact>
            <SharedFact v-if="map._markerCount" icon="mdi-map-marker" icon-color="#3fa777" :label="$t('maps.markers')">{{ map._markerCount }}</SharedFact>
            <v-spacer />
            <v-btn icon="mdi-pencil" variant="text" size="x-small" :title="$t('common.edit')" :aria-label="$t('common.edit')" @click.stop="editMap(map)" />
            <v-btn icon="mdi-delete" variant="text" size="x-small" :title="$t('common.delete')" :aria-label="$t('common.delete')" @click.stop="deleteMap(map)" />
          </div>
          <p v-if="map.description" class="map-card__text">{{ map.description }}</p>
        </article>
      </SharedCardGrid>

      <v-empty-state
        v-else-if="!loading"
        icon="mdi-map"
        :title="$t('maps.noMaps')"
        :text="$t('maps.noMapsText')"
      >
        <template #actions>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showUploadDialog = true">
            {{ $t('maps.upload') }}
          </v-btn>
        </template>
      </v-empty-state>
    </v-container>

    <!-- Map Viewer (map selected) - Inline instead of dialog -->
    <div v-else class="map-viewer-container">
      <!-- Header Bar -->
      <div class="map-header">
        <v-btn icon="mdi-arrow-left" variant="text" @click="closeMap" />
        <h2 class="map-title">{{ selectedMap.name }}</h2>
        <v-chip v-if="selectedMap.version_name" size="small" class="ml-2">
          {{ selectedMap.version_name }}
        </v-chip>
        <v-spacer />
        <!-- Active mode indicator -->
        <v-chip
          v-if="addMode"
          color="primary"
          closable
          class="mr-2"
          :prepend-icon="addModeIcon"
          @click:close="addMode = null"
        >
          {{ addModeLabel }}
        </v-chip>

        <v-btn :prepend-icon="listOpen ? 'mdi-format-list-bulleted-square' : 'mdi-format-list-bulleted'" :variant="listOpen ? 'flat' : 'text'" :color="listOpen ? 'primary' : undefined" size="small" class="mr-1" @click="listOpen = !listOpen">
          {{ $t('places.showList') }}
        </v-btn>

        <!-- Show to players (only with a running game) -->
        <GameTableShowMapButton :map-id="selectedMap.id" class="mr-1" />

        <!-- Where the gods have a hold: all of them, or one -->
        <v-menu v-if="world.gods.length">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" icon :variant="godLayer !== null ? 'flat' : 'text'" :color="godLayer !== null ? 'primary' : undefined" :aria-label="$t('gods.map')">
              <v-icon>mdi-creation</v-icon>
              <v-tooltip activator="parent" location="bottom">{{ $t('gods.map') }}</v-tooltip>
            </v-btn>
          </template>
          <v-card class="pa-3" border elevation="8">
            <GodsPick :gods="world.godsAZ" :current="godLayer" @pick="godLayer = $event.id">
              <template #first>
                <v-list density="compact" bg-color="transparent" class="pt-0">
                  <v-list-item v-if="godLayer !== null" prepend-icon="mdi-eye-off" :title="$t('gods.mapOff')" @click="godLayer = null" />
                  <v-list-item prepend-icon="mdi-creation" :title="$t('gods.mapAll')" :active="godLayer === 0" @click="godLayer = 0" />
                </v-list>
              </template>
            </GodsPick>
          </v-card>
        </v-menu>

        <!-- Fog of war -->
        <v-btn
          icon="mdi-weather-fog"
          :variant="fogMode ? 'flat' : 'text'"
          :color="fogMode ? 'primary' : undefined"
          :aria-label="$t('maps.fog.title')"
          @click="toggleFogMode"
        >
          <v-icon>mdi-weather-fog</v-icon>
          <v-tooltip activator="parent" location="bottom">{{ $t('maps.fog.title') }}</v-tooltip>
        </v-btn>

        <!-- Measure button -->
        <v-btn
          icon="mdi-ruler"
          :variant="measureMode ? 'flat' : 'text'"
          :color="measureMode ? 'primary' : undefined"
          @click="toggleMeasureMode"
        />

        <v-menu>
          <template #activator="{ props: menuProps }">
            <v-btn icon="mdi-plus" variant="text" v-bind="menuProps" />
          </template>
          <v-list density="compact">
            <v-list-item
              prepend-icon="mdi-map-marker-plus"
              :title="$t('maps.addMarker')"
              @click="startAddMarker"
            />
            <v-list-item
              prepend-icon="mdi-map-marker-radius"
              :title="$t('maps.addArea')"
              @click="startAddArea"
            />
            <v-list-item
              prepend-icon="mdi-weather-partly-cloudy"
              :title="$t('maps.addClimateArea')"
              @click="startAddClimate"
            />
          </v-list>
        </v-menu>
      </div>

      <div v-if="filterOptions.length > 0" class="map-filter-row">
        <!-- Filters: place categories (coloured like their pins) and other kinds of markers -->
        <div class="filter-chips" :title="$t('places.filterHint')">
          <v-chip
            v-for="opt in filterOptions"
            :key="opt.key"
            :prepend-icon="opt.icon"
            :variant="activeFilters.has(opt.key) ? 'flat' : 'outlined'"
            :color="opt.color"
            size="small"
            class="mr-1"
            @click="toggleFilter(opt.key)"
          >
            {{ opt.label }} <span class="ml-1 opacity-60">{{ opt.count }}</span>
          </v-chip>
          <v-btn icon="mdi-cog-outline" size="x-small" variant="text" :title="$t('places.manage')" @click="categoriesOpen = true" />
        </div>
      </div>

      <!-- Map Content -->
      <div class="map-content">
        <!-- Everything on this map, following the filters; click to fly there and open it -->
        <div v-if="listOpen" class="map-list">
          <v-text-field v-model="listSearch" :placeholder="$t('places.searchList')" prepend-inner-icon="mdi-magnify" variant="solo-filled" flat density="compact" hide-details clearable class="ma-2 flex-grow-0" />
          <div class="map-list__scroll">
            <div v-if="!listGroups.length" class="text-body-small text-medium-emphasis pa-3">{{ $t('places.nothing') }}</div>
            <template v-for="g in listGroups" :key="g.key">
              <div class="map-list__head" :style="{ color: g.color || undefined }">
                <v-icon size="x-small" class="mr-1">{{ g.icon }}</v-icon>{{ g.label }} <span class="ml-1 opacity-60">{{ g.items.length }}</span>
              </div>
              <button v-for="m in g.items" :key="m.id" type="button" class="map-list__item" @click="focusFromList(m)">
                <span class="map-list__dot" :style="{ background: markerColor(m) }" />
                <span class="text-truncate">{{ m.custom_label || m.entity_name }}</span>
              </button>
            </template>
          </div>
        </div>
        <ClientOnly>
          <MapsMapViewer
            ref="viewerRef"
            :map="selectedMap"
            :markers="filteredMarkers"
            :glows="glows"
            :areas="selectedMapAreas"
            :climate-areas="selectedMapClimateAreas"
            :climate-weather="climateWeatherByZone"
            :measure-points="measurePoints"
            :fog="showFog && mapFog.ready.value ? mapFog.fog.value : null"
            :fog-tool="fogMode && mapFog.ready.value ? { mode: fogToolMode, radius: FOG_BRUSH_SIZES[fogBrush] } : null"
            :ping-enabled="shownToPlayers"
            @fog-stroke="mapFog.addStroke"
            @long-press="onLongPress"
            @map-right-click="onMapRightClick"
            @marker-click="onMarkerClick"
            @marker-right-click="onMarkerRightClick"
            @map-click="onMapClick"
            @marker-drag="onMarkerDrag"
            @marker-drag-into-area="onMarkerDragIntoArea"
            @marker-drag-out-of-area="onMarkerDragOutOfArea"
            @area-click="onAreaClick"
            @area-right-click="onAreaRightClick"
            @area-drag="onAreaDrag"
            @climate-area-right-click="onClimateAreaRightClick"
            @climate-area-drag="onClimateAreaDrag"
          />
        </ClientOnly>
        <MapsMapNoteDialog v-model:show="showNoteDialog" @send="sendNote" />
        <MapsMapFogToolbar
          v-if="fogMode"
          v-model:mode="fogToolMode"
          v-model:size="fogBrush"
          :can-undo="mapFog.canUndo.value"
          :disabled="!mapFog.ready.value"
          @undo="mapFog.undo"
          @reveal-all="mapFog.revealAll"
          @cover-all="mapFog.coverAll"
        />
        <!-- Help badges -->
        <div class="map-help-badges">
          <!-- Measure mode hints -->
          <template v-if="measureMode">
            <v-chip size="small" color="primary" prepend-icon="mdi-ruler">
              {{ $t('maps.measuring') }}
            </v-chip>
            <!-- Warning if no scale set -->
            <v-chip
              v-if="!selectedMap?.scale_value"
              size="small"
              color="warning"
              prepend-icon="mdi-alert"
              class="measure-warning"
            >
              {{ $t('maps.measureNoScale') }}
            </v-chip>
            <v-chip v-else-if="measurePoints.length > 0" size="small" color="secondary">
              {{ $t('maps.measureTotal', { distance: measuredDistance.toFixed(1), unit: selectedMap?.scale_unit || '?' }) }}
            </v-chip>
            <v-chip size="small" variant="tonal" prepend-icon="mdi-cursor-default-click">
              {{ $t('maps.measureClick') }}
            </v-chip>
            <v-chip size="small" variant="tonal" prepend-icon="mdi-keyboard-esc">
              {{ $t('maps.measureFinish') }}
            </v-chip>
          </template>
          <!-- Fog mode hint -->
          <v-chip v-else-if="fogMode" size="small" variant="tonal" prepend-icon="mdi-brush">
            {{ $t('maps.fog.hint') }}
          </v-chip>
          <!-- Area mode hint -->
          <v-chip
            v-else-if="addMode === 'area'"
            size="small"
            color="primary"
            prepend-icon="mdi-map-marker-radius"
          >
            {{ $t('maps.clickToPlaceArea') }}
          </v-chip>
          <!-- Default hints -->
          <template v-else>
            <v-chip size="small" variant="tonal" prepend-icon="mdi-cursor-default-click">
              {{ $t('maps.helpClick') }}
            </v-chip>
            <v-chip size="small" variant="tonal" prepend-icon="mdi-cursor-default-click-outline">
              {{ $t('maps.helpRightClick') }}
            </v-chip>
            <v-chip size="small" variant="tonal" prepend-icon="mdi-cursor-move">
              {{ $t('maps.helpDrag') }}
            </v-chip>
            <v-chip size="small" variant="tonal" prepend-icon="mdi-gesture-tap-hold">
              {{ $t('maps.helpDragArea') }}
            </v-chip>
            <template v-if="shownToPlayers">
              <v-chip size="small" variant="tonal" prepend-icon="mdi-target">
                {{ $t('maps.helpPing') }}
              </v-chip>
              <v-chip size="small" variant="tonal" prepend-icon="mdi-message-text-outline">
                {{ $t('maps.helpNote') }}
              </v-chip>
            </template>
          </template>
        </div>
      </div>
    </div>

    <!-- Upload Dialog -->
    <v-dialog v-model="showUploadDialog" max-width="500">
      <v-card>
        <v-card-title>{{ $t('maps.upload') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="uploadForm.name"
            :label="$t('maps.name')"
            variant="outlined"
            class="mb-3"
          />
          <v-textarea
            v-model="uploadForm.description"
            :label="$t('maps.descriptionOptional')"
            variant="outlined"
            rows="2"
            class="mb-3"
          />
          <v-text-field
            v-model="uploadForm.version_name"
            :label="$t('maps.versionNameOptional')"
            :placeholder="$t('maps.versionNamePlaceholder')"
            variant="outlined"
            class="mb-3"
          />
          <v-file-input
            v-model="uploadForm.file"
            :label="$t('maps.mapImage')"
            accept="image/*"
            variant="outlined"
            prepend-icon="mdi-map"
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showUploadDialog = false">{{ $t('maps.cancel') }}</v-btn>
          <v-btn
            color="primary"
            :loading="uploading"
            :disabled="!uploadForm.name || !uploadForm.file"
            @click="uploadMap"
          >
            {{ $t('maps.upload') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Edit Map Dialog -->
    <v-dialog v-model="showEditDialog" max-width="500">
      <v-card>
        <v-card-title>{{ $t('maps.edit') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="editForm.name"
            :label="$t('maps.name')"
            variant="outlined"
            class="mb-3"
          />
          <v-textarea
            v-model="editForm.description"
            :label="$t('maps.descriptionOptional')"
            variant="outlined"
            rows="2"
            class="mb-3"
          />
          <v-text-field
            v-model="editForm.version_name"
            :label="$t('maps.versionNameOptional')"
            :placeholder="$t('maps.versionNamePlaceholder')"
            variant="outlined"
            class="mb-3"
          />
          <v-divider class="my-4" />
          <div class="text-title-small mb-2">{{ $t('maps.scale') }}</div>
          <v-row dense>
            <v-col cols="4">
              <v-text-field
                v-model.number="editForm.scale_value"
                :label="$t('maps.scaleValue')"
                :placeholder="$t('maps.scaleValuePlaceholder')"
                variant="outlined"
                type="number"
                min="0"
                density="compact"
              />
            </v-col>
            <v-col cols="4">
              <v-text-field
                v-model.number="editForm.scale_height"
                :label="$t('maps.scaleHeight')"
                :placeholder="$t('maps.scaleHeightAuto')"
                persistent-placeholder
                variant="outlined"
                type="number"
                min="0"
                density="compact"
              />
            </v-col>
            <v-col cols="4">
              <v-select
                v-model="editForm.scale_unit"
                :label="$t('maps.scaleUnit')"
                :items="scaleUnitOptions"
                variant="outlined"
                density="compact"
                clearable
              />
            </v-col>
          </v-row>
          <div class="text-body-small text-medium-emphasis mb-3">
            {{ $t('maps.scaleHint') }}
          </div>

          <v-divider class="my-4" />
          <v-file-input
            v-model="editForm.newImage"
            :label="$t('maps.replaceImage')"
            accept="image/*"
            variant="outlined"
            prepend-icon="mdi-image-edit"
          />
          <v-alert
            v-if="editForm.newImage"
            type="warning"
            variant="tonal"
            density="compact"
            class="mt-2"
          >
            {{ $t('maps.replaceImageHint') }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showEditDialog = false">{{ $t('maps.cancel') }}</v-btn>
          <v-btn
            color="primary"
            :loading="saving"
            :disabled="!editForm.name"
            @click="saveMapEdit"
          >
            {{ $t('maps.save') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Add/Edit Marker Dialog -->
    <PlaceCategoryManager v-model="categoriesOpen" />

    <MapsMapMarkerEditDialog
      v-model:show="showAddMarkerDialog"
      :map-id="selectedMap?.id || 0"
      :marker="editingMarker"
      :position="markerPosition"
      @saved="onMarkerSaved"
      @deleted="onMarkerDeleted"
    />

    <!-- Add/Edit Area Dialog -->
    <MapsMapAreaEditDialog
      v-model:show="showAddAreaDialog"
      :map-id="selectedMap?.id || 0"
      :area="editingArea"
      :position="areaPosition"
      @saved="onAreaSaved"
      @deleted="onAreaDeleted"
    />

    <!-- Pick a climate zone to paint at the clicked spot -->
    <v-dialog v-model="showAddClimateDialog" max-width="420">
      <v-card>
        <v-card-title>{{ $t('maps.addClimateArea') }}</v-card-title>
        <v-card-text>
          <div v-if="climateZoneOptions.length === 0" class="text-medium-emphasis">
            {{ $t('maps.noClimateZones') }}
          </div>
          <v-list v-else density="compact">
            <v-list-item
              v-for="zone in climateZoneOptions"
              :key="zone.id"
              :prepend-icon="zone.icon || 'mdi-earth'"
              :title="zone.name"
              @click="createClimateArea(zone.id)"
            >
              <template #prepend>
                <v-avatar :color="zone.color || 'primary'" size="20" class="mr-3" />
              </template>
            </v-list-item>
          </v-list>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showAddClimateDialog = false">{{ $t('common.cancel') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Resize / delete a climate circle (right-click) -->
    <v-dialog v-model="showEditClimateDialog" max-width="420">
      <v-card v-if="editingClimateArea">
        <v-card-title class="d-flex align-center ga-2">
          <v-avatar :color="editingClimateArea.zone_color || 'primary'" size="20" />
          {{ editingClimateArea.zone_name }}
        </v-card-title>
        <v-card-text>
          <div class="text-body-small text-medium-emphasis mb-1">{{ $t('maps.radius') }}</div>
          <v-slider
            v-model="climateAreaRadius"
            :min="2"
            :max="50"
            :step="1"
            thumb-label
            color="primary"
            hide-details
          />
        </v-card-text>
        <v-card-actions>
          <v-btn color="error" variant="text" prepend-icon="mdi-delete" @click="deleteClimateArea">
            {{ $t('common.delete') }}
          </v-btn>
          <v-spacer />
          <v-btn variant="text" @click="showEditClimateDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="saveClimateAreaRadius">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Delete Confirmation -->
    <UiDeleteConfirmDialog
      v-model="showDeleteDialog"
      :title="$t('maps.delete')"
      :message="$t('maps.deleteConfirm', { name: deletingMap?.name })"
      :loading="deleting"
      @confirm="confirmDelete"
    />

    <!-- Location Assignment Dialog (when marker dragged into area) -->
    <v-dialog v-model="showLocationAssignDialog" max-width="450">
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon start color="primary">mdi-map-marker-check</v-icon>
          {{ $t('maps.assignLocation') }}
        </v-card-title>
        <v-card-text>
          <p>{{ $t('maps.assignLocationQuestion', {
            entity: pendingLocationAssign?.marker?.entity_name,
            location: pendingLocationAssign?.area?.location_name,
          }) }}</p>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="cancelLocationAssign">
            {{ $t('common.no') }}
          </v-btn>
          <v-btn color="primary" :loading="assigningLocation" @click="confirmLocationAssign">
            {{ $t('common.yes') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Location Removal Dialog (when marker dragged out of area) -->
    <v-dialog v-model="showLocationRemoveDialog" max-width="450">
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon start color="warning">mdi-map-marker-off</v-icon>
          {{ $t('maps.removeLocation') }}
        </v-card-title>
        <v-card-text>
          <p>{{ $t('maps.removeLocationQuestion', {
            entity: pendingLocationRemove?.marker?.entity_name,
            location: pendingLocationRemove?.previousArea?.location_name,
          }) }}</p>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="cancelLocationRemove">
            {{ $t('common.no') }}
          </v-btn>
          <v-btn color="warning" :loading="removingLocation" @click="confirmLocationRemove">
            {{ $t('common.yes') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Area Move/Resize Conflict Dialog (when markers fall outside area) -->
    <v-dialog v-model="showAreaConflictDialog" max-width="500" persistent>
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon start color="warning">mdi-alert-circle</v-icon>
          {{ $t('maps.areaConflict') }}
        </v-card-title>
        <v-card-text>
          <p class="mb-4">
            {{ $t('maps.areaConflictMessage', {
              count: affectedMarkers.length,
              location: pendingAreaChange?.area?.location_name,
            }) }}
          </p>

          <!-- List of affected markers -->
          <v-list v-if="affectedMarkers.length > 0" density="compact" class="mb-4">
            <v-list-item v-for="marker in affectedMarkers" :key="marker.id">
              <template #prepend>
                <v-icon :color="getEntityColor(marker.entity_type)">
                  {{ getEntityIcon(marker.entity_type) }}
                </v-icon>
              </template>
              <v-list-item-title>{{ marker.entity_name }}</v-list-item-title>
            </v-list-item>
          </v-list>

          <v-radio-group v-model="areaConflictAction" hide-details>
            <v-radio value="move" :label="$t('maps.areaConflictMove')" />
            <v-radio value="keep" :label="$t('maps.areaConflictKeep')" />
            <v-radio value="remove" :label="$t('maps.areaConflictRemove')" />
          </v-radio-group>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="cancelAreaChange">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn color="primary" :loading="applyingAreaChange" @click="confirmAreaChange">
            {{ $t('common.confirm') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { strongest } from '~~/types/champions'
import type { CampaignMap, MapMarker, MapArea, MapClimateArea } from '~~/types/map'
import { ENTITY_TYPE_ICONS, ENTITY_TYPE_COLORS } from '~~/types/map'
import { useSnackbarStore } from '~/stores/snackbar'
import PlaceCategoryManager from '~/components/places/PlaceCategoryManager.vue'
import { FOG_BRUSH_SIZES, NOTE_MS, PING_MS, pingColor, type FogBrushSize, type FogMode } from '~~/types/fog'

const { t } = useI18n()
const snackbarStore = useSnackbarStore()
const campaignStore = useCampaignStore()
const activeCampaignId = computed(() => campaignStore.activeCampaignId)

// State
const maps = ref<CampaignMap[]>([])
const loading = ref(false)
const uploading = ref(false)
const deleting = ref(false)

const showUploadDialog = ref(false)
const showEditDialog = ref(false)
const showAddMarkerDialog = ref(false)
const showAddAreaDialog = ref(false)
const showAddClimateDialog = ref(false)
const showEditClimateDialog = ref(false)
const editingClimateArea = ref<MapClimateArea | null>(null)
const climateAreaRadius = ref(8)
const showDeleteDialog = ref(false)
const openEntry = useOpenEntry()

// Climate-area placement: clicked position + the campaign's zones to pick from.
const climatePosition = ref<{ x: number, y: number } | null>(null)
interface ClimateZoneOption { id: number, name: string, color: string | null, icon: string | null }
const climateZoneOptions = ref<ClimateZoneOption[]>([])

async function loadClimateZoneOptions() {
  if (!activeCampaignId.value) return
  try {
    climateZoneOptions.value = await $fetch<ClimateZoneOption[]>(
      `/api/campaigns/${activeCampaignId.value}/climate-zones`,
    )
  }
  catch (error) {
    console.error('Failed to load climate zones:', error)
  }
}

// Current in-game day's weather per zone — fed into the map tooltips so a zone
// circle shows "name · 38° Sunny" on hover. zoneId → { weather_type, temperature }.
const climateWeatherByZone = ref<Record<number, { weather_type: string, temperature: number | null }>>({})

async function loadClimateWeather() {
  if (!activeCampaignId.value) {
    climateWeatherByZone.value = {}
    return
  }
  try {
    // The config endpoint nests the row under `config`.
    const configResp = await $fetch<{ config: { current_year: number, current_month: number, current_day: number } }>(
      '/api/calendar/config',
      { query: { campaignId: activeCampaignId.value } },
    )
    const cfg = configResp.config
    const rows = await $fetch<Array<{ zone_id: number | null, day: number, weather_type: string, temperature: number | null }>>(
      '/api/calendar/weather',
      {
        query: {
          campaignId: activeCampaignId.value,
          year: cfg.current_year,
          month: cfg.current_month,
          allZones: 'true',
        },
      },
    )
    const map: Record<number, { weather_type: string, temperature: number | null }> = {}
    for (const r of rows) {
      if (r.zone_id != null && r.day === cfg.current_day) {
        map[r.zone_id] = { weather_type: r.weather_type, temperature: r.temperature }
      }
    }
    climateWeatherByZone.value = map
  }
  catch (error) {
    console.error('Failed to load climate weather:', error)
  }
}

// Mode for what happens on map click
type AddMode = 'marker' | 'area' | 'climate' | null
const addMode = ref<AddMode>(null)

const selectedMap = ref<CampaignMap | null>(null)
const selectedMapMarkers = ref<MapMarker[]>([])
const selectedMapAreas = ref<MapArea[]>([])
const selectedMapClimateAreas = ref<MapClimateArea[]>([])
const deletingMap = ref<CampaignMap | null>(null)

// Entity type filter
const activeFilters = ref<Set<string>>(new Set())

// Place categories colour location pins and drive the filters
const places = usePlacesStore()
watch(() => campaignStore.activeCampaignIdNumber, id => places.load(id), { immediate: true })
const categoriesOpen = ref(false)

/** Filter key of a marker: its place category for places, its kind for everything else */
function markerKey(m: MapMarker): string {
  if (m.entity_type === 'Location') return `cat:${places.categoryOf(m.entity_id)?.id ?? 'none'}`
  return `type:${m.entity_type ?? 'other'}`
}
function markerColor(m: MapMarker): string {
  if (m.custom_color) return m.custom_color
  if (m.entity_type === 'Location') return places.categoryOf(m.entity_id)?.color ?? ENTITY_TYPE_COLORS.Location ?? '#888'
  return (m.entity_type && ENTITY_TYPE_COLORS[m.entity_type]) || '#888'
}

const filterOptions = computed(() => {
  const counts = new Map<string, number>()
  for (const m of selectedMapMarkers.value) counts.set(markerKey(m), (counts.get(markerKey(m)) ?? 0) + 1)
  return [...counts.entries()].map(([key, count]) => {
    if (key.startsWith('cat:')) {
      const cat = places.categories.find(c => `cat:${c.id}` === key)
      return { key, count, label: cat?.name ?? t('places.uncategorized'), icon: cat?.icon ?? 'mdi-map-marker', color: cat?.color ?? undefined, order: cat ? cat.sort_order : 900 }
    }
    const type = key.slice(5)
    return { key, count, label: t(`nav.${type.toLowerCase()}s`), icon: ENTITY_TYPE_ICONS[type] || 'mdi-help', color: ENTITY_TYPE_COLORS[type], order: 1000 }
  }).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
})

// Filtered markers based on active filters (none selected = everything); pins take their category's colour and icon
// Gods on the map: null = off, 0 = the strongest at each pin, otherwise one god
const world = useWorldStore()
const tone = useThemeTone()
const godLayer = ref<number | null>(null)
onMounted(() => world.load(campaignStore.activeCampaignIdNumber))
const glows = computed(() => (godLayer.value === null
  ? []
  : filteredMarkers.value.flatMap((m) => {
      const hold = strongest(world.holdsOn(m.entity_id).filter(h => !godLayer.value || h.god_id === godLayer.value))
      const god = world.godOf(hold?.god_id)
      return hold && god ? [{ x: m.x, y: m.y, color: tone(god.color), strength: hold.strength, secret: hold.secret }] : []
    })))
const filteredMarkers = computed(() => {
  const shown = activeFilters.value.size === 0 ? selectedMapMarkers.value : selectedMapMarkers.value.filter(m => activeFilters.value.has(markerKey(m)))
  return shown.map((m) => {
    const cat = m.entity_type === 'Location' ? places.categoryOf(m.entity_id) : null
    return cat ? { ...m, custom_color: m.custom_color ?? cat.color, custom_icon: m.custom_icon ?? cat.icon } : m
  })
})

// The list beside the map
const listOpen = ref(false)
const listSearch = ref('')
const listGroups = computed(() => {
  const q = (listSearch.value ?? '').toLowerCase().trim()
  const items = filteredMarkers.value.filter(m => !q || (m.custom_label || m.entity_name || '').toLowerCase().includes(q))
  return filterOptions.value
    .map(o => ({ ...o, items: items.filter(m => markerKey(m) === o.key).sort((a, b) => (a.entity_name ?? '').localeCompare(b.entity_name ?? '')) }))
    .filter(g => g.items.length)
})
function focusFromList(m: MapMarker) {
  ;(viewerRef.value as { focusMarker?: (m: MapMarker) => void } | null)?.focusMarker?.(m)
  openEntry(m.entity_type, m.entity_id, m.entity_name ?? '')
}

// Toggle filter for an entity type
function toggleFilter(entityType: string) {
  if (activeFilters.value.has(entityType)) {
    activeFilters.value.delete(entityType)
  }
  else {
    activeFilters.value.add(entityType)
  }
  // Trigger reactivity
  activeFilters.value = new Set(activeFilters.value)
}

const uploadForm = ref({
  name: '',
  description: '',
  version_name: '',
  file: null as File | null,
})

const editForm = ref({
  name: '',
  description: '',
  version_name: '',
  scale_value: null as number | null,
  scale_height: null as number | null,
  scale_unit: null as string | null,
  newImage: null as File | null,
})

// Scale unit options for measurement
// Imperial units are listed first (and preselected) when the Imperial unit
// system is on; metric first otherwise.
const { isImperial, distanceUnit } = useUnits()
const scaleUnitOptions = computed(() => {
  const imperial = [
    { value: 'miles', title: 'Miles' },
    { value: 'ft', title: 'Feet (ft)' },
    { value: 'leagues', title: 'Leagues' },
  ]
  const metric = [
    { value: 'km', title: 'Kilometer (km)' },
    { value: 'm', title: 'Meter (m)' },
  ]
  return isImperial.value ? [...imperial, ...metric] : [...metric, ...imperial]
})
const editingMap = ref<CampaignMap | null>(null)
const saving = ref(false)

// Measurement tool state
const measureMode = ref(false)
const measurePoints = ref<{ x: number, y: number }[]>([])

// Width ÷ height of the current map image, for maps with no height set
const mapImageAspect = ref<number | null>(null)
watch(() => selectedMap.value?.image_url, (url) => {
  mapImageAspect.value = null
  if (!url || !import.meta.client) return
  const img = new Image()
  img.onload = () => {
    if (selectedMap.value?.image_url === url && img.naturalHeight) {
      mapImageAspect.value = img.naturalWidth / img.naturalHeight
    }
  }
  img.src = `/uploads/${url}`
}, { immediate: true })

// Calculate total measured distance
const measuredDistance = computed(() => {
  if (measurePoints.value.length < 2 || !selectedMap.value?.scale_value) {
    return 0
  }

  // Points are stored as % of width (x) and % of height (y), so each axis
  // needs its own real-world size. Height falls back to the image's shape.
  const width = selectedMap.value.scale_value
  const height = selectedMap.value.scale_height
    || (mapImageAspect.value ? width / mapImageAspect.value : width)

  let totalDistance = 0
  for (let i = 1; i < measurePoints.value.length; i++) {
    const p1 = measurePoints.value[i - 1]!
    const p2 = measurePoints.value[i]!
    const dx = ((p2.x - p1.x) / 100) * width
    const dy = ((p2.y - p1.y) / 100) * height
    totalDistance += Math.sqrt(dx * dx + dy * dy)
  }

  return totalDistance
})

function toggleMeasureMode() {
  measureMode.value = !measureMode.value
  if (!measureMode.value) {
    // Clear measurement when exiting
    measurePoints.value = []
  }
  else {
    // Disable other modes
    addMode.value = null
    fogMode.value = false
  }
}

// Fog of war: painted per map, visible while painting or while players see the map
const gameTableStore = useGameTableStore()
const mapFog = useMapFog()
const fogMode = ref(false)
const fogToolMode = ref<FogMode>('reveal')
const fogBrush = ref<FogBrushSize>('medium')
const shownToPlayers = computed(() => !!selectedMap.value && gameTableStore.table?.shown_map_id === selectedMap.value.id)
const showFog = computed(() => fogMode.value || shownToPlayers.value)

// Pings: long press on a shown map - everyone at the table sees it pulse
const viewerRef = ref<{ ping: (x: number, y: number, label: string, color: string, durationMs?: number) => void } | null>(null)

function onLongPress(position: { x: number, y: number }) {
  if (!selectedMap.value || !shownToPlayers.value) return
  viewerRef.value?.ping(position.x, position.y, t('gameTable.map.you'), pingColor('dm'), PING_MS)
  gameTableStore.ping(selectedMap.value.id, position.x, position.y)
    .catch(error => console.error('[GameTable] Ping failed:', error))
}

// Notes: right-click on the shown map - a short text that pulses for a few seconds
const showNoteDialog = ref(false)
const notePosition = ref<{ x: number, y: number } | null>(null)

function onMapRightClick(position: { x: number, y: number }) {
  if (!shownToPlayers.value) return
  notePosition.value = position
  showNoteDialog.value = true
}

function sendNote(text: string) {
  if (!selectedMap.value || !notePosition.value) return
  const { x, y } = notePosition.value
  viewerRef.value?.ping(x, y, text, pingColor('dm'), NOTE_MS)
  gameTableStore.ping(selectedMap.value.id, x, y, text)
    .catch(error => console.error('[GameTable] Note failed:', error))
}

useTablePings(() => gameTableStore.table?.id, (ping) => {
  if (ping.mapId !== selectedMap.value?.id) return
  viewerRef.value?.ping(ping.x, ping.y, ping.name, pingColor(ping.from), PING_MS)
})

// Fog never fails silently: big / full / not saved -> tell the DM
watch(() => mapFog.size.value, (size, previous) => {
  if (size === previous) return
  if (size === 'big') snackbarStore.warning(t('maps.fog.big'))
  else if (size === 'full') snackbarStore.error(t('maps.fog.full'))
})
watch(() => mapFog.saveFailed.value, (failed) => {
  if (failed) snackbarStore.error(t('maps.fog.saveFailed'))
})

function toggleFogMode() {
  fogMode.value = !fogMode.value
  if (fogMode.value) {
    addMode.value = null
    measureMode.value = false
    measurePoints.value = []
  }
}

function addMeasurePoint(x: number, y: number) {
  measurePoints.value.push({ x, y })
}

function clearMeasurement() {
  measurePoints.value = []
}

const editingMarker = ref<MapMarker | null>(null)
const markerPosition = ref<{ x: number, y: number } | null>(null)

const editingArea = ref<MapArea | null>(null)
const areaPosition = ref<{ x: number, y: number } | null>(null)

// Entity preview state

// Location assignment dialog state (when marker dragged into area)
const showLocationAssignDialog = ref(false)
const assigningLocation = ref(false)
const pendingLocationAssign = ref<{
  marker: MapMarker
  area: MapArea
  x: number
  y: number
} | null>(null)

// Location removal dialog state (when marker dragged out of area)
const showLocationRemoveDialog = ref(false)
const removingLocation = ref(false)
const pendingLocationRemove = ref<{
  marker: MapMarker
  previousArea: MapArea
  x: number
  y: number
} | null>(null)

// Area move/resize conflict dialog state
const showAreaConflictDialog = ref(false)
const applyingAreaChange = ref(false)
const areaConflictAction = ref<'move' | 'keep' | 'remove'>('move')
const affectedMarkers = ref<MapMarker[]>([])
const pendingAreaChange = ref<{
  area: MapArea
  type: 'drag' | 'resize'
  newX?: number
  newY?: number
  newRadius?: number
  oldX: number
  oldY: number
  oldRadius: number
} | null>(null)

// Load maps
async function loadMaps() {
  if (!activeCampaignId.value) return

  loading.value = true
  try {
    maps.value = await $fetch<CampaignMap[]>('/api/maps', {
      query: { campaignId: activeCampaignId.value },
    })
  }
  catch (error) {
    console.error('Failed to load maps:', error)
  }
  finally {
    loading.value = false
  }
}

// Select map and load details
async function selectMap(map: CampaignMap) {
  selectedMap.value = map
  addMode.value = 'marker' // Default mode when opening map
  fogMode.value = false
  mapFog.load(map.id).catch(error => console.error('Failed to load fog:', error))

  try {
    const details = await $fetch<CampaignMap & { markers: MapMarker[], areas: MapArea[], climateAreas: MapClimateArea[] }>(`/api/maps/${map.id}`)
    selectedMap.value = details
    selectedMapMarkers.value = details.markers || []
    selectedMapAreas.value = details.areas || []
    selectedMapClimateAreas.value = details.climateAreas || []
    await loadClimateZoneOptions()
    await loadClimateWeather()
  }
  catch (error) {
    console.error('Failed to load map details:', error)
  }
}

// Close map and go back to selection
function closeMap() {
  selectedMap.value = null
  selectedMapMarkers.value = []
  selectedMapAreas.value = []
  selectedMapClimateAreas.value = []
  addMode.value = null
  measureMode.value = false
  measurePoints.value = []
  fogMode.value = false
  mapFog.close()
}

// Reload just the climate areas for the current map.
async function reloadClimateAreas() {
  if (!selectedMap.value) return
  try {
    const details = await $fetch<{ climateAreas: MapClimateArea[] }>(`/api/maps/${selectedMap.value.id}`)
    selectedMapClimateAreas.value = details.climateAreas || []
  }
  catch (error) {
    console.error('Failed to reload climate areas:', error)
  }
}

// Upload new map
async function uploadMap() {
  if (!activeCampaignId.value || !uploadForm.value.file) return

  uploading.value = true
  try {
    // First create the map with a placeholder image
    const map = await $fetch<CampaignMap>('/api/maps', {
      method: 'POST',
      body: {
        campaignId: activeCampaignId.value,
        name: uploadForm.value.name,
        description: uploadForm.value.description || null,
        version_name: uploadForm.value.version_name || null,
        image_url: 'placeholder', // Will be updated after upload
      },
    })

    // Then upload the image
    if (!uploadForm.value.file) return
    const formData = new FormData()
    formData.append('image', uploadForm.value.file)

    await $fetch(`/api/maps/${map.id}/upload-image`, {
      method: 'POST',
      body: formData,
    })

    // Reload maps
    await loadMaps()

    // Reset form and close upload dialog
    uploadForm.value = { name: '', description: '', version_name: '', file: null as File | null }
    showUploadDialog.value = false

    // Open the newly created map directly
    await selectMap(map)
  }
  catch (error: unknown) {
    console.error('Failed to upload map:', error)
    // Show translated error message
    const errorMessage = (error as { statusMessage?: string })?.statusMessage
    if (errorMessage === 'INVALID_FILE_TYPE') {
      snackbarStore.error(t('maps.errors.invalidFileType'))
    }
    else if (errorMessage === 'FILE_TOO_LARGE') {
      snackbarStore.error(t('maps.errors.fileTooLarge'))
    }
    else {
      snackbarStore.error(t('maps.errors.uploadFailed'))
    }
  }
  finally {
    uploading.value = false
  }
}

function onMarkerClick(marker: MapMarker) {
  if (marker.entity_type && marker.entity_id) {
    openEntry(marker.entity_type, marker.entity_id, marker.entity_name)
  }
}

function onMarkerRightClick(marker: MapMarker) {
  // Edit marker on right-click
  editingMarker.value = marker
  markerPosition.value = { x: marker.x, y: marker.y }
  showAddMarkerDialog.value = true
}

function onMapClick(position: { x: number, y: number }) {
  // Painting fog - clicks are brush dabs, nothing else
  if (fogMode.value) return

  // Measure mode: add point
  if (measureMode.value) {
    addMeasurePoint(position.x, position.y)
    return
  }

  if (addMode.value === 'climate') {
    // Pick which zone to paint at the clicked position.
    climatePosition.value = position
    showAddClimateDialog.value = true
    addMode.value = null
    return
  }

  if (addMode.value === 'area') {
    // Create new area at clicked position
    editingArea.value = null
    areaPosition.value = position
    showAddAreaDialog.value = true
    addMode.value = null
  }
  else {
    // Default: Create new marker at clicked position
    editingMarker.value = null
    markerPosition.value = position
    showAddMarkerDialog.value = true
    addMode.value = null
  }
}

// Start add modes (from menu)
function startAddMarker() {
  addMode.value = 'marker'
  fogMode.value = false
  // User will click on map to set position
}

function startAddArea() {
  addMode.value = 'area'
  fogMode.value = false
  // User will click on map to set position
}

function startAddClimate() {
  addMode.value = 'climate'
  fogMode.value = false
  // User will click on the map, then pick a zone in the dialog
}

const addModeIcon = computed(() => {
  if (addMode.value === 'marker') return 'mdi-map-marker-plus'
  if (addMode.value === 'climate') return 'mdi-weather-partly-cloudy'
  return 'mdi-map-marker-radius'
})
const addModeLabel = computed(() => {
  if (addMode.value === 'marker') return t('maps.addingMarker')
  if (addMode.value === 'climate') return t('maps.addingClimate')
  return t('maps.addingArea')
})

// Create a climate circle once the user picked a zone for the clicked position.
async function createClimateArea(zoneId: number) {
  if (!selectedMap.value || !climatePosition.value) return
  try {
    await $fetch(`/api/maps/${selectedMap.value.id}/climate-areas`, {
      method: 'POST',
      body: {
        zone_id: zoneId,
        center_x: climatePosition.value.x,
        center_y: climatePosition.value.y,
      },
    })
    await reloadClimateAreas()
  }
  catch (error) {
    console.error('Failed to create climate area:', error)
    snackbarStore.error(t('calendar.climateZoneError'))
  }
  finally {
    showAddClimateDialog.value = false
    climatePosition.value = null
  }
}

// Right-click opens an edit popup: resize (radius) + delete. Mirrors how
// location areas are edited.
function onClimateAreaRightClick(area: MapClimateArea) {
  editingClimateArea.value = area
  climateAreaRadius.value = area.radius
  showEditClimateDialog.value = true
}

async function saveClimateAreaRadius() {
  if (!selectedMap.value || !editingClimateArea.value) return
  try {
    await $fetch(`/api/maps/${selectedMap.value.id}/climate-areas/${editingClimateArea.value.id}`, {
      method: 'PATCH',
      body: { radius: climateAreaRadius.value },
    })
    await reloadClimateAreas()
    showEditClimateDialog.value = false
  }
  catch (error) {
    console.error('Failed to resize climate area:', error)
    snackbarStore.error(t('calendar.climateZoneError'))
  }
}

async function onClimateAreaDrag(data: { area: MapClimateArea, x: number, y: number }) {
  if (!selectedMap.value) return
  try {
    await $fetch(`/api/maps/${selectedMap.value.id}/climate-areas/${data.area.id}`, {
      method: 'PATCH',
      body: { center_x: data.x, center_y: data.y },
    })
    await reloadClimateAreas()
  }
  catch (error) {
    console.error('Failed to move climate area:', error)
    snackbarStore.error(t('calendar.climateZoneError'))
    // Revert the optimistic drag to the server position.
    await reloadClimateAreas()
  }
}

async function deleteClimateArea() {
  if (!selectedMap.value || !editingClimateArea.value) return
  try {
    await $fetch(`/api/maps/${selectedMap.value.id}/climate-areas/${editingClimateArea.value.id}`, { method: 'DELETE' })
    await reloadClimateAreas()
    showEditClimateDialog.value = false
  }
  catch (error) {
    console.error('Failed to delete climate area:', error)
    snackbarStore.error(t('calendar.climateZoneError'))
    // Keep the dialog open + resync so the circle stays consistent with the DB.
    await reloadClimateAreas()
  }
}

async function onMarkerSaved(_marker: MapMarker) {
  // Reload markers for current map
  await reloadMarkers()
}

async function onMarkerDeleted(_markerId: number) {
  // Reload markers for current map
  await reloadMarkers()
}

async function onMarkerDrag(data: { marker: MapMarker, x: number, y: number }) {
  // Update marker position via API
  try {
    await $fetch(`/api/maps/${selectedMap.value?.id}/markers/${data.marker.id}`, {
      method: 'PATCH',
      body: {
        x: data.x,
        y: data.y,
      },
    })
    // Reload to get fresh data
    await reloadMarkers()
  }
  catch (error) {
    console.error('Failed to update marker position:', error)
  }
}

// Handler: Marker dragged INTO an area circle
function onMarkerDragIntoArea(data: { marker: MapMarker, area: MapArea, x: number, y: number }) {
  // Show confirmation dialog to assign location
  pendingLocationAssign.value = data
  showLocationAssignDialog.value = true
}

// Handler: Marker dragged OUT OF an area circle
function onMarkerDragOutOfArea(data: { marker: MapMarker, previousArea: MapArea, x: number, y: number }) {
  // Show confirmation dialog to remove location
  pendingLocationRemove.value = data
  showLocationRemoveDialog.value = true
}

// Confirm: Assign location to entity
async function confirmLocationAssign() {
  if (!pendingLocationAssign.value) return

  assigningLocation.value = true
  try {
    const { marker, area } = pendingLocationAssign.value

    // Update the entity's location_id via API
    await $fetch(`/api/entities/${marker.entity_id}/location`, {
      method: 'PATCH',
      body: {
        location_id: area.location_id,
      },
    })

    showLocationAssignDialog.value = false
    pendingLocationAssign.value = null
  }
  catch (error) {
    console.error('Failed to assign location:', error)
  }
  finally {
    assigningLocation.value = false
  }
}

// Cancel: Don't assign location
function cancelLocationAssign() {
  showLocationAssignDialog.value = false
  pendingLocationAssign.value = null
}

// Confirm: Remove location from entity
async function confirmLocationRemove() {
  if (!pendingLocationRemove.value) return

  removingLocation.value = true
  try {
    const { marker } = pendingLocationRemove.value

    // Clear the entity's location_id via API
    await $fetch(`/api/entities/${marker.entity_id}/location`, {
      method: 'PATCH',
      body: {
        location_id: null,
      },
    })

    showLocationRemoveDialog.value = false
    pendingLocationRemove.value = null
  }
  catch (error) {
    console.error('Failed to remove location:', error)
  }
  finally {
    removingLocation.value = false
  }
}

// Cancel: Don't remove location
function cancelLocationRemove() {
  showLocationRemoveDialog.value = false
  pendingLocationRemove.value = null
}

// Helper functions for entity display
function getEntityColor(entityType?: string): string {
  if (!entityType) return 'grey'
  return ENTITY_TYPE_COLORS[entityType] || 'grey'
}

function getEntityIcon(entityType?: string): string {
  if (!entityType) return 'mdi-help'
  return ENTITY_TYPE_ICONS[entityType] || 'mdi-help'
}

// Check if a marker is inside a circle area
function isMarkerInsideArea(marker: MapMarker, centerX: number, centerY: number, radius: number): boolean {
  const dx = marker.x - centerX
  const dy = marker.y - centerY
  const distance = Math.sqrt(dx * dx + dy * dy)
  return distance <= radius
}

// Find markers that are inside the area at the given position/radius
function findMarkersInsideArea(centerX: number, centerY: number, radius: number): MapMarker[] {
  return selectedMapMarkers.value.filter(marker =>
    isMarkerInsideArea(marker, centerX, centerY, radius),
  )
}

// Handler: Area was dragged to new position
function onAreaDrag(data: { area: MapArea, x: number, y: number }) {
  const { area, x, y } = data

  // Find markers that were inside the old position but are outside the new position
  const oldMarkers = findMarkersInsideArea(area.center_x, area.center_y, area.radius)
  const newMarkers = findMarkersInsideArea(x, y, area.radius)

  // Markers that fall outside after the move
  const markersOutside = oldMarkers.filter(m => !newMarkers.some(nm => nm.id === m.id))

  if (markersOutside.length > 0) {
    // Show conflict dialog
    affectedMarkers.value = markersOutside
    pendingAreaChange.value = {
      area,
      type: 'drag',
      newX: x,
      newY: y,
      oldX: area.center_x,
      oldY: area.center_y,
      oldRadius: area.radius,
    }
    areaConflictAction.value = 'move'
    showAreaConflictDialog.value = true
  }
  else {
    // No conflicts - apply directly
    applyAreaUpdate(area.id, { center_x: x, center_y: y })
  }
}

// Apply area update via API
async function applyAreaUpdate(areaId: number, updates: { center_x?: number, center_y?: number, radius?: number }) {
  try {
    await $fetch(`/api/maps/${selectedMap.value?.id}/areas/${areaId}`, {
      method: 'PATCH',
      body: updates,
    })
    await reloadMapData()
  }
  catch (error) {
    console.error('Failed to update area:', error)
  }
}

// Cancel area change - revert visually
function cancelAreaChange() {
  showAreaConflictDialog.value = false
  affectedMarkers.value = []
  pendingAreaChange.value = null
  // Reload to revert any visual changes
  reloadMapData()
}

// Confirm area change based on selected action
async function confirmAreaChange() {
  if (!pendingAreaChange.value) return

  applyingAreaChange.value = true
  try {
    const { area, type, newX, newY, newRadius, oldX, oldY, oldRadius } = pendingAreaChange.value

    // Build area update based on change type
    const areaUpdate: { center_x?: number, center_y?: number, radius?: number } = {}
    if (type === 'drag' && newX !== undefined && newY !== undefined) {
      areaUpdate.center_x = newX
      areaUpdate.center_y = newY
    }
    else if (type === 'resize' && newRadius !== undefined) {
      areaUpdate.radius = newRadius
    }

    // Handle markers based on selected action
    if (areaConflictAction.value === 'move') {
      // Move markers with the area
      const dx = (newX ?? oldX) - oldX
      const dy = (newY ?? oldY) - oldY
      const radiusScale = newRadius !== undefined ? newRadius / oldRadius : 1

      for (const marker of affectedMarkers.value) {
        // Calculate new position relative to area center
        if (type === 'drag') {
          // Move markers by the same delta
          await $fetch(`/api/maps/${selectedMap.value?.id}/markers/${marker.id}`, {
            method: 'PATCH',
            body: {
              x: marker.x + dx,
              y: marker.y + dy,
            },
          })
        }
        else if (type === 'resize') {
          // Scale marker position relative to center
          const relX = marker.x - oldX
          const relY = marker.y - oldY
          await $fetch(`/api/maps/${selectedMap.value?.id}/markers/${marker.id}`, {
            method: 'PATCH',
            body: {
              x: oldX + relX * radiusScale,
              y: oldY + relY * radiusScale,
            },
          })
        }
      }
    }
    else if (areaConflictAction.value === 'remove') {
      // Remove location_id from affected entities
      for (const marker of affectedMarkers.value) {
        await $fetch(`/api/entities/${marker.entity_id}/location`, {
          method: 'PATCH',
          body: { location_id: null },
        })
      }
    }
    // 'keep' action: do nothing with markers, just update area

    // Apply area update
    await applyAreaUpdate(area.id, areaUpdate)

    showAreaConflictDialog.value = false
    affectedMarkers.value = []
    pendingAreaChange.value = null
  }
  catch (error) {
    console.error('Failed to apply area change:', error)
  }
  finally {
    applyingAreaChange.value = false
  }
}

// Area event handlers
function onAreaClick(area: MapArea) {
  openEntry('location', area.location_id, area.location_name)
}

function onAreaRightClick(area: MapArea) {
  // Edit area on right-click
  editingArea.value = area
  areaPosition.value = { x: area.center_x, y: area.center_y }
  showAddAreaDialog.value = true
}

async function onAreaSaved(_area: MapArea) {
  // Reload map data
  await reloadMapData()
}

async function onAreaDeleted(_areaId: number) {
  // Reload map data
  await reloadMapData()
}

async function reloadMapData() {
  if (selectedMap.value) {
    try {
      const details = await $fetch<CampaignMap & { markers: MapMarker[], areas: MapArea[] }>(`/api/maps/${selectedMap.value.id}`)
      selectedMapMarkers.value = details.markers || []
      selectedMapAreas.value = details.areas || []
    }
    catch (error) {
      console.error('Failed to reload map data:', error)
    }
  }
}

// Alias for backwards compatibility
const reloadMarkers = reloadMapData

function editMap(map: CampaignMap) {
  editingMap.value = map
  editForm.value = {
    name: map.name,
    description: map.description || '',
    version_name: map.version_name || '',
    scale_value: map.scale_value,
    scale_height: map.scale_height,
    scale_unit: map.scale_unit || distanceUnit.value,
    newImage: null,
  }
  showEditDialog.value = true
}

async function saveMapEdit() {
  if (!editingMap.value) return

  saving.value = true
  try {
    // Update map metadata
    let updated = await $fetch<CampaignMap>(`/api/maps/${editingMap.value.id}`, {
      method: 'PATCH',
      body: {
        name: editForm.value.name,
        description: editForm.value.description || null,
        version_name: editForm.value.version_name || null,
        scale_value: editForm.value.scale_value || null,
        scale_height: editForm.value.scale_height || null,
        scale_unit: editForm.value.scale_unit || null,
      },
    })

    // Upload new image if provided
    if (editForm.value.newImage) {
      const formData = new FormData()
      formData.append('image', editForm.value.newImage)

      updated = await $fetch<CampaignMap>(`/api/maps/${editingMap.value.id}/upload-image`, {
        method: 'POST',
        body: formData,
      })
    }

    // Update in maps list
    const index = maps.value.findIndex(m => m.id === updated.id)
    if (index !== -1) {
      maps.value[index] = { ...maps.value[index], ...updated }
    }

    // Update selectedMap if it's the one being edited
    if (selectedMap.value?.id === updated.id) {
      selectedMap.value = { ...selectedMap.value, ...updated }
    }

    showEditDialog.value = false
    editingMap.value = null
  }
  catch (error: unknown) {
    console.error('Failed to update map:', error)
    // Show translated error message
    const errorMessage = (error as { statusMessage?: string })?.statusMessage
    if (errorMessage === 'INVALID_FILE_TYPE') {
      snackbarStore.error(t('maps.errors.invalidFileType'))
    }
    else if (errorMessage === 'FILE_TOO_LARGE') {
      snackbarStore.error(t('maps.errors.fileTooLarge'))
    }
    else {
      snackbarStore.error(t('maps.errors.updateFailed'))
    }
  }
  finally {
    saving.value = false
  }
}

function deleteMap(map: CampaignMap) {
  deletingMap.value = map
  showDeleteDialog.value = true
}

async function confirmDelete() {
  if (!deletingMap.value) return

  deleting.value = true
  try {
    await $fetch(`/api/maps/${deletingMap.value.id}`, { method: 'DELETE' })
    await loadMaps()
    showDeleteDialog.value = false
    deletingMap.value = null
  }
  catch (error) {
    console.error('Failed to delete map:', error)
  }
  finally {
    deleting.value = false
  }
}

// Handle ESC key to exit measure mode
function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && measureMode.value) {
    clearMeasurement()
    measureMode.value = false
  }
}

// Load on mount
const route = useRoute()
onMounted(() => {
  loadMaps().then(() => {
    // A link to one map
    const linked = maps.value.find(m => m.id === Number(route.query.map))
    if (linked) selectMap(linked)
  })
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

// Reload when campaign changes
watch(activeCampaignId, () => {
  loadMaps()
  closeMap() // Close any open map when campaign changes
})

const bar = useGrowingList({ key: 'maps', own: true, items: () => maps.value, name: m => m.name, words: m => m.description ?? '' })
</script>

<style scoped>
.maps-page {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.map-viewer-container {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--v-layout-top, 64px) - 8px);
  overflow: hidden;
  margin: -12px;
}

/* Hide Leaflet attribution */
.map-viewer-container :deep(.leaflet-control-attribution) {
  display: none;
}

/* Style Leaflet zoom controls to match theme */
.map-viewer-container :deep(.leaflet-control-zoom) {
  border: none;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.map-viewer-container :deep(.leaflet-control-zoom a) {
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  border: none;
  width: 36px;
  height: 36px;
  line-height: 36px;
  font-size: 18px;
  font-weight: 500;
  transition: background-color 0.2s;
}

.map-viewer-container :deep(.leaflet-control-zoom a:hover) {
  background: rgba(var(--v-theme-primary), 0.1);
  color: rgb(var(--v-theme-primary));
}

.map-viewer-container :deep(.leaflet-control-zoom-in) {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)) !important;
  border-radius: 8px 8px 0 0;
}

.map-viewer-container :deep(.leaflet-control-zoom-out) {
  border-radius: 0 0 8px 8px;
}

.map-header {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  background: rgb(var(--v-theme-surface));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  flex-shrink: 0;
  gap: 8px;
}

.map-filter-row {
  padding: 6px 16px;
  background: rgb(var(--v-theme-surface));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  flex-shrink: 0;
}

.filter-chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 0;
}

.map-title {
  font-size: 1.25rem;
  font-weight: 500;
  margin: 0;
}

.map-content {
  flex: 1;
  position: relative;
  overflow: hidden;
}

.map-list {
  position: absolute;
  top: 12px;
  left: 56px;
  bottom: 12px;
  width: 280px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  background: rgba(var(--v-theme-surface), 0.96);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.15);
  border-radius: 12px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.4);
}
.map-list__scroll {
  overflow-y: auto;
  flex: 1;
  padding: 0 6px 8px;
}
.map-list__head {
  display: flex;
  align-items: center;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 10px 8px 4px;
}
.map-list__item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  text-align: left;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: rgb(var(--v-theme-on-surface));
  cursor: pointer;
}
.map-list__item:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.map-list__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.map-help-badges {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 1000;
  pointer-events: none;
}

/* Make help badges more visible on any background */
.map-help-badges :deep(.v-chip) {
  background: rgba(var(--v-theme-surface), 0.95) !important;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  backdrop-filter: blur(4px);
}

/* Map selection cards - equal height */
.map-card {
  overflow: hidden;
  cursor: pointer;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 12px;
  transition: border-color 0.15s;
}
.map-card:hover,
.map-card:focus-visible {
  border-color: rgb(var(--v-theme-primary));
  outline: none;
}
.map-card__pic {
  display: block;
  width: 100%;
  height: 200px;
  object-fit: cover;
}
.map-card__row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 8px 8px 8px 12px;
}
.map-card__name {
  font-size: 16px;
}
.map-card__text {
  padding: 0 12px 10px;
  margin: 0;
  font-size: 13.5px;
}
</style>
