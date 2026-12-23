<template>
  <SharedListCard
    :id="`${kind}-${entity.id}`"
    :name="entity.name"
    :color="ENTITY_COLORS[kind]"
    :icon="icon ?? ENTITY_PREVIEW_CONFIG[kind].icon"
    :icon-color="iconColor"
    :image="entity.image_url"
    :facts="facts?.join(' · ')"
    :pinned="pinned"
    :lit="isHighlighted"
    :faded="!!entity.archived_at"
    :bare-foot="!shownCounts.length && !groups?.length && !tags.tagsFor(entity.id).length"
    @open="emit('view', entity)"
    @image="showImage = true"
    @contextmenu.prevent="quickLink.openContextMenu"
  >
    <template v-if="kind === 'npc'" #mark><SharedEntityIcon type="npc" :status="status" size="17" class="align-self-center" /></template>
    <template v-if="pills?.length || entity.archived_at" #pills>
      <SharedFact v-if="entity.archived_at" icon="mdi-archive" color="#d19a2a">{{ $t('common.archived') }}</SharedFact>
      <SharedFact v-for="p in pills" :key="`${p.icon}-${p.text}`" :icon="p.icon" :color="p.color" :icon-color="p.iconColor" :label="p.label"><span class="text-truncate">{{ p.text }}</span></SharedFact>
    </template>
    <slot />
    <template v-if="line || saysMore" #text>
      <template v-if="line"><strong :style="{ color: tone(line.color) }">{{ line.label }}</strong> {{ line.text }}</template>
      <SharedCardText v-else :text="text" />
    </template>
    <template #foot>
      <SharedLinkCount v-for="c in shownCounts" :key="c.key" :n="c.n!" :label="$t(`${words}.badgeTooltips.${c.key}`)" :icon="c.look.icon" :color="c.look.color" @click.stop="emit('open-tab', entity, c.tab)" />
      <v-chip v-for="g in groups" :key="g.id" :prepend-icon="g.icon || 'mdi-folder-multiple'" :color="g.color || undefined" size="x-small" variant="tonal" @click.stop="emit('open-group', g.id)">{{ g.name }}</v-chip>
      <SharedTagPinner :entity-id="entity.id" @click.stop />
    </template>
    <template #tools>
      <SharedPinButton :entity-id="entity.id" size="x-small" />
      <v-btn icon="mdi-pencil" size="x-small" variant="text" :title="$t('common.edit')" :aria-label="$t('common.edit')" @click="emit('edit', entity)" />
      <v-menu location="bottom end">
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-dots-vertical" size="x-small" variant="text" :title="$t('common.actions')" :aria-label="$t('common.actions')" />
        </template>
        <v-list density="compact" min-width="210">
          <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click="emit('edit', entity)" />
          <v-list-item
            v-if="kind !== 'player' && gameTable.table"
            :prepend-icon="shared ? 'mdi-share-variant' : 'mdi-share-variant-outline'"
            :title="shared ? $t('gameTable.share.shared') : $t('gameTable.share.action')"
            @click="gameTable.openShareDialog(kind as ShareType, entity.id, entity.name)"
          />
          <SharedEntityMoveMenu
            v-if="folderType && campaign.activeCampaignIdNumber"
            :entity-id="entity.id"
            :campaign-id="campaign.activeCampaignIdNumber"
            :entity-type="folderType"
            :current-folder-id="entity.folder_id ?? null"
            as-item
            @moved="emit('moved', entity, $event.toFolderId, $event.folderName)"
            @move-error="emit('move-error', $event)"
          />
          <v-list-item prepend-icon="mdi-graph" :title="$t('chaos.title')" :to="`/chaos/${entity.id}`" :active="false" />
          <v-list-item v-if="entity.image_url" prepend-icon="mdi-download" :title="$t('common.download')" @click="emit('download', entity)" />
          <v-list-item :prepend-icon="entity.archived_at ? 'mdi-package-up' : 'mdi-archive-arrow-down'" :title="entity.archived_at ? $t('common.unarchive') : $t('common.archive')" @click="emit('archive', entity)" />
          <v-divider class="my-1" />
          <v-list-item prepend-icon="mdi-delete" base-color="error" :title="$t('common.delete')" @click="emit('delete', entity)" />
        </v-list>
      </v-menu>
    </template>

    <!-- Drawn in overlays; inside the card so it stays a single element for the grid -->
    <ImagePreviewDialog v-if="entity.image_url" v-model="showImage" :image-url="`/uploads/${entity.image_url}`" :title="entity.name" :subtitle="facts?.join(' • ')" :download-file-name="entity.name" />
    <QuickLinkContextMenu v-model="quickLink.showContextMenu.value" v-bind="quickLink.contextMenuProps.value" @select="quickLink.handleQuickLinkSelect" @added-to-group="quickLink.handleAddedToGroup" @create-group="quickLink.handleCreateGroup" />
    <QuickLinkEntitySelectDialog v-model="quickLink.showEntitySelectDialog.value" v-bind="quickLink.entitySelectDialogProps.value" @linked="quickLink.handleLinked" />
  </SharedListCard>
</template>

<script lang="ts">
</script>

<script setup lang="ts" generic="T extends ListEntity">
import type { EntityFolderType } from '~~/types/folder'
import type { GroupInfo } from '~~/types/group'
import type { SourceEntityType } from '~~/types/quick-link'
import type { EntityPreviewType } from './EntityPreviewDialog.vue'
import ImagePreviewDialog from './ImagePreviewDialog.vue'
import QuickLinkContextMenu from './QuickLinkContextMenu.vue'
import QuickLinkEntitySelectDialog from './QuickLinkEntitySelectDialog.vue'
import { COUNT_LOOKS, ENTITY_COLORS } from '~/utils/entityColors'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'

export interface ListEntity { id: number, name: string, image_url?: string | null, archived_at?: string | null, folder_id?: number | null }
export interface ListPill { text: string, icon?: string, color?: string, iconColor?: string, label?: string }

/**
 * The card every list uses: picture, name, one line of facts, pills, a bit of
 * text, and only the links that exist. Click opens it to read; edit and the
 * rest wait at the corner.
 */
type ShareType = Parameters<ReturnType<typeof useGameTableStore>['openShareDialog']>[0]

const props = defineProps<{
  entity: T
  kind: Exclude<EntityPreviewType, 'quest' | 'location'>
  /** Word group in the translations: npcs, items, ... */
  words: string
  sourceType: SourceEntityType
  icon?: string
  /** For the picture tile when the entry has no picture */
  iconColor?: string
  status?: string | null
  facts?: string[]
  pills?: ListPill[]
  /** One line off the people card ("Wants ...") instead of the description */
  line?: { label: string, color: string, text: string } | null
  text?: string | null
  /** What's linked, by badge name; `tabs` says which edit tab each one opens when the names differ */
  counts?: Partial<Record<string, number>>
  tabs?: Partial<Record<string, string>>
  groups?: GroupInfo[]
  folderType?: EntityFolderType
  isHighlighted?: boolean
}>()
const emit = defineEmits<{
  'view': [entity: T]
  'edit': [entity: T]
  'download': [entity: T]
  'archive': [entity: T]
  'delete': [entity: T]
  'open-group': [groupId: number]
  'create-group': [entityId: number]
  'linked': []
  'open-tab': [entity: T, tab: string]
  'moved': [entity: T, toFolderId: number | null, folderName: string | null]
  'move-error': [error: unknown]
}>()

const tone = useThemeTone()
const campaign = useCampaignStore()
const gameTable = useGameTableStore()
const pinboard = usePinboardStore()
const tags = useTagsStore()
const showImage = ref(false)
// A description that only repeats the name isn't worth the line
const saysMore = computed(() => !!props.text && props.text.replace(/[\s*#.]+/g, ' ').trim() !== props.entity.name.trim())
const pinned = computed(() => pinboard.isPinned(props.entity.id))
const shared = computed(() => props.kind !== 'player' && !!gameTable.shareOf(props.kind as ShareType, props.entity.id))
const shownCounts = computed(() => Object.entries(props.counts ?? {}).filter(([, n]) => n).map(([key, n]) => ({ key, n, tab: props.tabs?.[key] ?? key, look: COUNT_LOOKS[`${props.kind}.${key}`] ?? COUNT_LOOKS[key] ?? { icon: 'mdi-link', color: '#8a94a0' } })))

const quickLink = useQuickLink({
  entityId: props.entity.id,
  entityName: props.entity.name,
  sourceType: props.sourceType,
  groups: computed(() => props.groups),
  onLinked: () => emit('linked'),
  onCreateGroup: () => emit('create-group', props.entity.id),
})
</script>
