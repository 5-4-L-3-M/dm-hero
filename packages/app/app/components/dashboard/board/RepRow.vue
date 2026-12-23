<template>
  <button type="button" class="bare rep-row" @click="open" @pointerenter="kind && hover.over(kind, track.subject_id, $event.currentTarget as HTMLElement)" @pointerleave="hover.out()">
    <span class="rep-row__pic" :class="{ 'rep-row__pic--thing': kind !== 'npc' }">
      <img v-if="image" :src="`/uploads/${image}`" alt="" loading="lazy" />
      <SharedEntityIcon v-else :id="track.subject_id" :type="track.subject_type" size="15" />
    </span>
    <span class="rep-row__name">{{ track.subject_name }}<small v-if="track.player_id"> · {{ track.player_name }}</small></span>
    <RepBar line :points="track.points" :type="track.subject_type" :kind="track.kind" />
  </button>
</template>

<script setup lang="ts">
import RepBar from '~/components/reputation/RepBar.vue'
import { toPreviewType } from '~/stores/entityTabs'
import type { RepTrack } from '~~/types/reputation'

/** One line: face, name, where they stand. */
const props = defineProps<{ track: RepTrack }>()
const tabs = useEntityTabsStore()
const story = useStoryBoardStore()
const hover = useHoverCardStore()
const kind = computed(() => toPreviewType(props.track.subject_type))
const image = computed(() => story.entityById(props.track.subject_id)?.image_url ?? null)
function open() {
  if (kind.value) tabs.open(kind.value, props.track.subject_id, props.track.subject_name)
}
</script>

<style scoped>
.rep-row {
  width: 100%;
  height: 32px;
  display: grid;
  grid-template-columns: 24px minmax(0, 1.1fr) minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 0 4px;
  border-radius: 8px;
  text-align: left;
}
.rep-row:hover,
.rep-row:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.rep-row__pic {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.rep-row__pic--thing {
  border-radius: 7px;
}
.rep-row__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.rep-row__name {
  font-size: 0.8125rem;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rep-row__name small {
  opacity: 0.6;
}
</style>
