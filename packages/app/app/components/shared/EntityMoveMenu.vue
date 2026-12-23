<template>
  <v-menu :location="asItem ? 'end' : 'bottom end'" :submenu="asItem" :close-on-content-click="true">
    <template #activator="{ props: menuProps }">
      <v-list-item v-if="asItem" v-bind="menuProps" prepend-icon="mdi-folder-move-outline" append-icon="mdi-chevron-right" :title="$t('folders.moveTo')" />
      <v-btn
        v-else
        v-bind="menuProps"
        icon="mdi-folder-move-outline"
        size="small"
        variant="text"
        :color="currentFolderId ? 'primary' : undefined"
        @click.stop
      >
        <v-icon>mdi-folder-move-outline</v-icon>
        <v-tooltip activator="parent" location="bottom">
          {{ $t('folders.moveTo') }}
        </v-tooltip>
      </v-btn>
    </template>

    <v-list density="compact" min-width="220">
      <v-list-subheader>{{ $t('folders.moveTo') }}</v-list-subheader>

      <v-list-item
        v-if="currentFolderId !== null"
        prepend-icon="mdi-folder-remove-outline"
        :title="$t('folders.removeFromFolder')"
        @click.stop="onSelect(null)"
      />
      <v-divider v-if="currentFolderId !== null && folders.length > 0" />

      <v-list-item
        v-for="folder in folders"
        :key="folder.id"
        :prepend-icon="folder.icon || 'mdi-folder'"
        :title="folder.name"
        :disabled="folder.id === currentFolderId"
        @click.stop="onSelect(folder.id)"
      />

      <v-list-item
        v-if="folders.length === 0 && currentFolderId === null"
        :title="$t('folders.noneYet')"
        disabled
      />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { EntityFolderType } from '~~/types/folder'
import { useFoldersStore } from '~/stores/folders'

const props = defineProps<{
  entityId: number
  campaignId: number
  entityType: EntityFolderType
  currentFolderId: number | null
  /** Drawn as a line in another menu instead of its own button */
  asItem?: boolean
}>()

const emit = defineEmits<{
  'moved': [payload: { entityId: number, fromFolderId: number | null, toFolderId: number | null, folderName: string | null }]
  'move-error': [error: unknown]
}>()

const foldersStore = useFoldersStore()

// Lazy: load on first menu open. Cheap-enough to also load eagerly since the
// store dedupes — keep eager so the menu is instant.
const folders = computed(() => foldersStore.folders(props.campaignId, props.entityType))

onMounted(() => {
  if (import.meta.client) {
    void foldersStore.load(props.campaignId, props.entityType)
  }
})

async function onSelect(toFolderId: number | null) {
  if (toFolderId === props.currentFolderId) return
  const from = props.currentFolderId
  const folderName = toFolderId === null
    ? null
    : (folders.value.find(f => f.id === toFolderId)?.name ?? null)
  try {
    await foldersStore.moveEntity(
      props.campaignId,
      props.entityType,
      props.entityId,
      from,
      toFolderId,
    )
    emit('moved', { entityId: props.entityId, fromFolderId: from, toFolderId, folderName })
  }
  catch (e) {
    emit('move-error', e)
  }
}
</script>
