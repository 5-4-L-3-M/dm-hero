<template>
  <div
    class="beat-row d-flex align-start pa-2 rounded"
    :class="{ 'beat-row--plain': plain, 'beat-row--done': beat.status === 'played' || beat.status === 'cut', 'beat-row--cut': beat.status === 'cut', 'beat-row--idea': beat.status === 'idea' }"
    role="button"
    tabindex="0"
    :aria-expanded="open"
    @click="open = !open"
    @keydown.enter="open = !open"
  >
    <v-icon class="beat-handle mr-1 mt-1 text-medium-emphasis" size="small" @click.stop>mdi-drag-vertical</v-icon>
    <v-icon class="mr-2 mt-1" size="small" :color="statusColor">{{ BEAT_KIND_ICONS[beat.kind] }}</v-icon>

    <div class="flex-grow-1 min-w-0">
      <div class="d-flex align-center ga-1">
        <span class="beat-title text-body-medium font-weight-medium">{{ beat.title }}</span>
        <v-icon v-if="beat.status === 'played'" size="x-small" color="success" :title="$t('story.beatStatus.played')">mdi-check-circle</v-icon>
        <v-icon v-else-if="beat.status === 'ready'" size="x-small" color="primary" :title="$t('story.beatStatus.ready')">mdi-circle</v-icon>
      </div>
      <!-- Folded: the first line of the details, so you know what it is without opening it -->
      <div v-if="!open && !plain && summary" class="beat-summary text-body-small">{{ summary }}</div>
      <!-- Fires when … (glows when the party is there) -->
      <div v-if="triggerText && (!plain || open || armed)" class="beat-trigger text-body-small" :class="{ 'beat-trigger--armed': armed }">
        <v-icon size="x-small" :color="armed ? 'warning' : undefined">mdi-lightning-bolt</v-icon>
        <span>{{ armed ? $t('story.trigger.armed') : $t('story.trigger.when') }} {{ triggerText }}</span>
      </div>
      <!-- Details: click the beat to unfold, click again to fold -->
      <div v-if="open" class="beat-details mt-1" @click.stop>
        <SharedFormattedText v-if="beat.body" :text="beat.body" class="text-body-small mb-1" />
        <div v-else class="text-body-small text-medium-emphasis mb-1">{{ $t('story.beat.noDetails') }}</div>
        <WorldRevealWarnings :beat-id="beat.id" />
        <div class="d-flex align-center"><v-chip size="x-small" variant="tonal" class="mr-1">{{ $t(`story.beatStatus.${beat.status}`) }}</v-chip><SharedMark :id="beat.id" target="beat" /></div>
      </div>
      <div v-if="(!plain || open) && (beat.location_name || beat.entities.length)" class="d-flex flex-wrap ga-1 mt-1">
        <v-chip v-if="beat.location_name" size="x-small" variant="tonal" :color="kindColor('location')" @click.stop>
          <v-icon start size="x-small">mdi-map-marker</v-icon>
          <SharedEntityLink :id="beat.location_id" type="Location" :name="beat.location_name" />
        </v-chip>
        <v-chip v-for="e in beat.entities.slice(0, open ? undefined : maxChips)" :key="e.id" size="x-small" variant="tonal" @click.stop>
          <v-icon start size="x-small">{{ entityIcon(e.type) }}</v-icon>
          <SharedEntityLink :id="e.id" :type="e.type" :name="e.name" />
        </v-chip>
        <v-chip v-if="!open && beat.entities.length > maxChips" size="x-small" variant="text">+{{ beat.entities.length - maxChips }}</v-chip>
      </div>
    </div>

    <v-btn
      icon="mdi-pencil"
      :title="$t('common.edit')"
      :aria-label="$t('common.edit')"
      variant="text"
      size="x-small"
      class="beat-edit"
      @click.stop="$emit('edit', beat)"
    />
    <v-btn
      icon="mdi-weather-night"
      :color="beat.tray_order !== null ? 'primary' : undefined"
      :title="beat.tray_order !== null ? $t('story.tray.remove') : $t('story.tray.add')"
      :aria-label="beat.tray_order !== null ? $t('story.tray.remove') : $t('story.tray.add')"
      variant="text"
      size="x-small"
      :class="{ 'beat-edit': beat.tray_order === null }"
      @click.stop="$emit('toggle-tray', beat)"
    />
  </div>
</template>

<script setup lang="ts">
import { kindColor } from '~/utils/entityColors'
import { BEAT_KIND_ICONS, isArmed, type StoryBeat } from '~~/types/story'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { toPreviewType } from '~/stores/entityTabs'

/** One beat on the board: click to unfold its details, pencil to edit; linked entries open in the side panel. */
const props = withDefaults(defineProps<{ beat: StoryBeat, maxChips?: number, /** Just the title until it's opened */ plain?: boolean }>(), { maxChips: 3 })
defineEmits<{ 'edit': [beat: StoryBeat], 'toggle-tray': [beat: StoryBeat] }>()

const open = ref(false)
const store = useStoryBoardStore()
const { t } = useI18n()
/** First line of the body, without markdown marks, kept short */
const summary = computed(() => {
  const line = (props.beat.body ?? '').split('\n').map(l => l.replace(/^[#>\-*\s]+/, '').replace(/\*\*|__|`/g, '').trim()).find(Boolean) ?? ''
  return line.length > 110 ? `${line.slice(0, 107)}…` : line
})
const triggerText = computed(() => [
  props.beat.trigger_location_name ? t('story.trigger.atPlace', { place: props.beat.trigger_location_name }) : '',
  props.beat.trigger_npc_name ? t('story.trigger.meets', { name: props.beat.trigger_npc_name }) : '',
  props.beat.trigger_note ?? '',
].filter(Boolean).join(' · '))
const armed = computed(() => isArmed(props.beat, store.nearby))
const statusColor = computed(() => ({ idea: undefined, ready: 'primary', played: 'success', cut: undefined })[props.beat.status])

function entityIcon(type: string) {
  const t = toPreviewType(type)
  return t ? ENTITY_PREVIEW_CONFIG[t].icon : 'mdi-link'
}
</script>

<style scoped>
.beat-row--idea {
  outline: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  outline-offset: -1px;
}
.beat-row {
  cursor: pointer;
  transition: background-color 0.15s;
}
.beat-row:hover,
.beat-row:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.06);
  outline: none;
}
.beat-row--done {
  opacity: 0.55;
}
.beat-row--cut .beat-title {
  text-decoration: line-through;
}
.beat-details {
  cursor: default;
}
.beat-summary {
  opacity: 0.6;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.beat-trigger {
  display: flex;
  align-items: center;
  gap: 4px;
  opacity: 0.65;
}
.beat-trigger--armed {
  opacity: 1;
  color: rgb(var(--v-theme-warning));
  font-weight: 600;
}
.beat-edit {
  opacity: 0.5;
}
.beat-row--plain .beat-handle,
.beat-row--plain .beat-edit {
  opacity: 0;
}
.beat-row--plain:hover .beat-handle,
.beat-row--plain:focus-within .beat-edit {
  opacity: 0.6;
}
@media (hover: none) {
  .beat-row--plain .beat-edit {
    opacity: 0.6;
  }
}
.beat-row:hover .beat-edit {
  opacity: 1;
}
.beat-handle {
  cursor: grab;
}
.min-w-0 {
  min-width: 0;
}
</style>
