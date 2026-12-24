<template>
  <SharedListCard
    :id="`group-${group.id}`"
    :name="group.name"
    :color="color"
    :icon="group.icon || 'mdi-folder-multiple'"
    :facts="totalMembers ? $t('groups.memberCount', totalMembers) : $t('groups.noMembers')"
    :pinned="pinboard.isGroupPinned(group.id)"
    :lit="isHighlighted"
    @open="$emit('view', group)"
    @contextmenu.prevent="openContextMenu"
  >
    <template v-if="typeCounts.length" #pills>
      <SharedLinkCount v-for="c in typeCounts" :key="c.type" class="mr-2" :n="c.n" :label="$t(`entityTypes.${c.type}`)" :icon="ENTITY_PREVIEW_CONFIG[c.kind].icon" :color="ENTITY_COLORS[c.kind]" @click.stop="$emit('open-tab', group, c.type)" />
    </template>
    <template v-if="short" #text>{{ short }}</template>
    <template #tools>
      <SharedPinButton :group-id="group.id" size="x-small" />
      <v-btn icon="mdi-pencil" size="x-small" variant="text" :title="$t('common.edit')" :aria-label="$t('common.edit')" @click="$emit('edit', group)" />
      <v-btn icon="mdi-delete" size="x-small" variant="text" :title="$t('common.delete')" :aria-label="$t('common.delete')" @click="$emit('delete', group)" />
    </template>
    <GroupsGroupAddMemberMenu v-model="showContextMenu" :position="contextMenuPosition" @select="handleAddMemberSelect" />
  </SharedListCard>
</template>

<script setup lang="ts">
import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'
import { ENTITY_COLORS } from '~/utils/entityColors'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { cardText } from '~/utils/formattedText'
import { tagline } from '~~/types/entity-peek'
import type { EntityGroup, GroupCounts } from '~~/types/group'

interface Props {
  group: EntityGroup
  counts?: GroupCounts | null
  isHighlighted?: boolean
}

const cards = useCardsStore()
const { nameOf } = useEntityNames()
const short = computed(() => tagline(props.group.description, cards.slots, l => cardText(l, nameOf)))

const props = withDefaults(defineProps<Props>(), {
  counts: null,
  isHighlighted: false,
})

const emit = defineEmits<{
  'view': [group: EntityGroup]
  'edit': [group: EntityGroup]
  'delete': [group: EntityGroup]
  'add-member': [group: EntityGroup, entityType: string]
  'open-tab': [group: EntityGroup, entityType: string]
}>()

const pinboard = usePinboardStore()
/** A group's own color; named ones ("primary") fall back to the quiet blue */
const color = computed(() => (/^#[0-9a-f]{6}$/i.test(props.group.color ?? '') ? props.group.color! : '#6f7fae'))

// Context menu state
const showContextMenu = ref(false)
const contextMenuPosition = ref({ x: 0, y: 0 })

function openContextMenu(event: MouseEvent) {
  contextMenuPosition.value = { x: event.clientX, y: event.clientY }
  showContextMenu.value = true
}

function handleAddMemberSelect(entityType: string) {
  emit('add-member', props.group, entityType)
}

// Total members count
const totalMembers = computed(() => {
  if (props.counts) return props.counts.total
  if (props.group._counts) return props.group._counts.total
  return 0
})

// Entity type counts (only show types with members)
const typeCounts = computed(() => {
  const byType = props.counts?.byType || props.group._counts?.byType || {}
  const order = ['NPC', 'Location', 'Item', 'Faction', 'Lore', 'Player']
  return order.filter(type => byType[type]).map(type => ({ type, n: byType[type]!, kind: type.toLowerCase() as EntityPreviewType }))
})
</script>
