<template>
  <v-icon :size="size" :style="{ color: tone(look.color) }" :aria-label="label || undefined" :role="label ? 'img' : undefined">
    {{ look.icon }}
    <v-tooltip v-if="label" activator="parent" location="top">{{ label }}</v-tooltip>
  </v-icon>
</template>

<script setup lang="ts">
import { ENTITY_COLORS } from '~/utils/entityColors'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { NO_STATUS_LOOK, npcStatusLook } from '~/utils/npc-icons'
import { toPreviewType } from '~/stores/entityTabs'

/**
 * The little picture beside a name. For people it also says how they are: a
 * green person is alive, a red skull is dead, a gold question mark is missing.
 */
const props = defineProps<{ type: string | null | undefined, id?: number | null, status?: string | null, size?: number | string, icon?: string }>()
const story = useStoryBoardStore()
const tone = useThemeTone()
const { t, te } = useI18n()
const kind = computed(() => toPreviewType(props.type))
const status = computed(() => kind.value !== 'npc' ? null : props.status ?? story.entityById(props.id)?.status ?? null)
const look = computed(() => {
  if (status.value) return npcStatusLook(status.value)
  // Known, but nobody said how they are
  if (kind.value === 'npc' && !props.icon && (props.status !== undefined || story.entityById(props.id))) return NO_STATUS_LOOK
  return kind.value ? { icon: props.icon ?? ENTITY_PREVIEW_CONFIG[kind.value].icon, color: ENTITY_COLORS[kind.value] } : { icon: 'mdi-link', color: '#8a8f98' }
})
const label = computed(() => status.value && te(`npcs.statuses.${status.value}`) ? t(`npcs.statuses.${status.value}`) : status.value ?? '')
</script>
