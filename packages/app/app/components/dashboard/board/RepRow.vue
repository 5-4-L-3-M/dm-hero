<template>
  <button type="button" class="bare rep-row" :style="{ '--tier': colorOf(row.tier) }" @click="$emit('open')" @pointerenter="kind && hover.over(kind, row.id, $event.currentTarget as HTMLElement)" @pointerleave="hover.out()">
    <span class="rep-row__pic">
      <img v-if="row.image" :src="`/uploads/${row.image}`" alt="" loading="lazy" />
      <b v-else>{{ row.name.replace(/^The\s+/i, '')[0] }}</b>
    </span>
    <span class="rep-row__name">{{ row.name }}</span>
    <span class="rep-row__faces">
      <img v-for="c in faces" :key="c.id" :src="`/uploads/${c.image}`" :alt="c.name" :title="c.name" :style="{ '--tier': c.color }" loading="lazy" />
    </span>
    <span class="rep-row__word">{{ $t(`reputation.tiers.${row.tier.key}`) }}</span>
  </button>
</template>

<script setup lang="ts">
import type { RepRowData } from '~/composables/useRepBoard'
import { toPreviewType } from '~/stores/entityTabs'
import { tierOf } from '~~/types/reputation'

/** One line: face, name, whose standing differs, and the word. */
const props = defineProps<{ row: RepRowData }>()
defineEmits<{ open: [] }>()
const story = useStoryBoardStore()
const hover = useHoverCardStore()
const { colorOf } = useRepBoard()
const kind = computed(() => toPreviewType(props.row.type))
const faces = computed(() => props.row.tracks.flatMap((c) => {
  const image = c.player_id && c.kind === 'rep' ? story.entityById(c.player_id)?.image_url : null
  return image ? [{ id: c.player_id, name: c.player_name ?? '', image, color: colorOf(tierOf(c.points, props.row.type)) }] : []
}))
</script>

<style scoped>
.rep-row {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  height: 42px;
  padding: 0 8px 0 4px;
  border-radius: 10px;
  text-align: left;
  container-type: inline-size;
}
.rep-row:hover,
.rep-row:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.rep-row__pic {
  display: grid;
  flex: none;
  place-items: center;
  width: 34px;
  height: 34px;
  overflow: hidden;
  border: 2px solid var(--tier);
  border-radius: 50%;
  font-size: 0.8125rem;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.rep-row__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.rep-row__name {
  flex: 1;
  min-width: 0;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 1.2;
}
.rep-row__faces {
  display: flex;
  gap: 3px;
}
.rep-row__faces img {
  width: 22px;
  height: 22px;
  object-fit: cover;
  object-position: top;
  border: 1.5px solid var(--tier);
  border-radius: 50%;
}
.rep-row__word {
  flex: none;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--tier);
}
@container (max-width: 300px) {
  .rep-row__faces {
    display: none;
  }
}
</style>
