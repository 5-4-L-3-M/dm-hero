<template>
  <div>
    <!-- One row: whatever filters the page has, the folders toggle, new folder -->
    <div class="folder-row">
      <slot />
      <v-spacer />
      <v-btn v-if="folders.length > 0" size="small" variant="text" class="text-none" prepend-icon="mdi-folder" :append-icon="collapsed ? 'mdi-chevron-right' : 'mdi-chevron-down'" :aria-expanded="!collapsed" @click="toggleCollapsed">
        {{ $t('folders.title') }} {{ folders.length }}
      </v-btn>
      <v-btn size="small" variant="text" class="text-none" prepend-icon="mdi-folder-plus-outline" @click="openCreate">
        {{ $t('folders.create') }}
      </v-btn>
    </div>

    <!-- Folder cards (collapsible), smaller than entry cards so many fit -->
    <v-expand-transition>
      <div v-if="folders.length > 0 && !collapsed" class="folder-row__grid">
        <FoldersFolderCard
          v-for="folder in folders"
          :key="folder.id"
          :folder="folder"
          @open="$emit('open', folder)"
          @edit="openEdit"
          @delete="confirmDelete"
        />
      </div>
    </v-expand-transition>

    <!-- Internal dialogs -->
    <FoldersFolderEditDialog
      v-model:show="showEditDialog"
      :campaign-id="campaignId"
      :entity-type="entityType"
      :folder="editingFolder"
      @saved="onSaved"
    />

    <v-dialog v-model="showDeleteConfirm" max-width="440">
      <v-card v-if="deletingFolder">
        <v-card-title>{{ $t('folders.deleteTitle') }}</v-card-title>
        <v-card-text>
          {{ $t('folders.deleteConfirm', { name: deletingFolder.name }) }}
          <div v-if="deletingFolder.entity_count > 0" class="text-medium-emphasis text-body-small mt-2">
            {{ $t('folders.deleteCascadeHint', deletingFolder.entity_count) }}
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showDeleteConfirm = false">
            {{ $t('common.cancel') }}
          </v-btn>
          <v-btn color="error" variant="flat" :loading="deleting" @click="doDelete">
            {{ $t('common.delete') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { EntityFolderType, EntityFolderWithCount, EntityFolder } from '~~/types/folder'
import { useFoldersStore } from '~/stores/folders'

const props = defineProps<{
  campaignId: number
  entityType: EntityFolderType
}>()

const emit = defineEmits<{
  'open': [folder: EntityFolderWithCount]
  'changed': []
  'folder-deleted': [folderId: number]
}>()

const foldersStore = useFoldersStore()

const folders = computed(() => foldersStore.folders(props.campaignId, props.entityType))

// Collapse state persists per entity type (NPC users may want it collapsed,
// Item users expanded). Stored in localStorage so it survives reloads.
const collapseKey = computed(() => `dm-hero-folders-collapsed-${props.entityType}`)
const collapsed = ref(false)

function hydrateCollapsed() {
  if (typeof localStorage === 'undefined') return
  try {
    collapsed.value = localStorage.getItem(collapseKey.value) === '1'
  }
  catch {
    // ignore
  }
}

function toggleCollapsed() {
  collapsed.value = !collapsed.value
  if (typeof localStorage === 'undefined') return
  try {
    if (collapsed.value) localStorage.setItem(collapseKey.value, '1')
    else localStorage.removeItem(collapseKey.value)
  }
  catch {
    // ignore
  }
}

if (import.meta.client) hydrateCollapsed()

onMounted(() => {
  if (import.meta.client) {
    void foldersStore.load(props.campaignId, props.entityType)
  }
})

// Reload when campaign or type changes (page-level switch)
watch(
  () => [props.campaignId, props.entityType] as const,
  ([cid, type]) => {
    if (import.meta.client) void foldersStore.load(cid, type)
  },
)

// --- Create / Edit ---
const showEditDialog = ref(false)
const editingFolder = ref<EntityFolderWithCount | null>(null)

function openCreate() {
  editingFolder.value = null
  showEditDialog.value = true
}

function openEdit(folder: EntityFolderWithCount) {
  editingFolder.value = folder
  showEditDialog.value = true
}

function onSaved(_folder: EntityFolder) {
  // Store invalidates the cache; trigger a fresh load.
  void foldersStore.load(props.campaignId, props.entityType, true)
  emit('changed')
}

// --- Delete ---
const showDeleteConfirm = ref(false)
const deletingFolder = ref<EntityFolderWithCount | null>(null)
const deleting = ref(false)

function confirmDelete(folder: EntityFolderWithCount) {
  deletingFolder.value = folder
  showDeleteConfirm.value = true
}

async function doDelete() {
  if (!deletingFolder.value) return
  const deletedId = deletingFolder.value.id
  deleting.value = true
  try {
    await foldersStore.remove(props.campaignId, props.entityType, deletedId)
    await foldersStore.load(props.campaignId, props.entityType, true)
    showDeleteConfirm.value = false
    deletingFolder.value = null
    emit('folder-deleted', deletedId)
    emit('changed')
  }
  finally {
    deleting.value = false
  }
}
</script>

<style scoped>
.folder-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
  margin-bottom: 10px;
}
.folder-row :deep(.kinds) {
  margin-bottom: 0;
}
.folder-row__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}
</style>
