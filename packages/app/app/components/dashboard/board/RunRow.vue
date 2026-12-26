<template>
  <div class="run-row" :class="{ 'run-row--next': next, 'run-row--skipped': beat.skipped || played, 'run-row--maybe': !!condition, 'run-row--big': big }" :style="{ '--quest': color }">
    <button type="button" class="bare run-row__open" :title="look.title === beat.title ? undefined : beat.title" @click="$emit('open')">
      <span class="run-row__pic">
        <img v-if="look.image" :src="`/uploads/${look.image}`" alt="" loading="lazy" />
        <StoryKind v-else :kind="beat.kind" short :size="22" />
        <span v-if="number || played" class="run-row__n"><v-icon v-if="played" size="13">mdi-check</v-icon><template v-else>{{ number }}</template></span>
      </span>
      <span class="run-row__text">
        <b>{{ look.title }}</b>
        <span class="run-row__sub">
          <StoryKind :kind="beat.kind" :size="14" />
          <span v-if="condition" class="run-row__if" :style="{ '--if': tone(conditionLook(condition).color) }"><v-icon size="13">{{ conditionLook(condition).icon }}</v-icon>{{ condition }}</span>
          <small v-if="where && (big || !condition)"><v-icon size="13" :style="{ color: colorOf('place') }">mdi-map-marker</v-icon>{{ where }}</small>
        </span>
      </span>
      <slot name="extra" />
      <span class="run-row__faces">
        <img v-for="e in look.faces.slice(0, 3)" :key="e.id" :src="`/uploads/${e.image}`" :alt="e.name" :title="e.name" loading="lazy" />
      </span>
    </button>
    <span v-if="!played" class="run-row__do">
      <slot name="more"><RunMove :beat="beat" /></slot>
      <button type="button" class="bare" :aria-label="beat.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow')" @click="story.setSkipped(beat, !beat.skipped)">
        <v-icon size="19">{{ beat.skipped ? 'mdi-restore' : 'mdi-debug-step-over' }}</v-icon>
        <v-tooltip activator="parent" location="top">{{ beat.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow') }}</v-tooltip>
      </button>
      <button type="button" class="bare run-row__check" :aria-label="$t('dashboardBoards.cards.nextSession.markPlayed')" @click="$emit('played')">
        <v-icon size="20">mdi-check</v-icon>
        <v-tooltip activator="parent" location="top">{{ $t('dashboardBoards.cards.nextSession.markPlayed') }}</v-tooltip>
      </button>
    </span>
  </div>
</template>

<script setup lang="ts">
import RunMove from './RunMove.vue'
import { conditionLook } from '~/utils/runGroups'
import { samePlace } from '~/utils/sceneHeadings'
import type { StoryBeat } from '~~/types/story'

/** One scene on the run sheet: its number in its quest's color, where it is or what has to happen first, and who is in it. */
const props = defineProps<{ beat: StoryBeat, /** Only what happens for sure has one */ number?: number, color: string, next?: boolean, /** On its own page, with room */ big?: boolean }>()
defineEmits<{ open: [], played: [] }>()
const story = useStoryBoardStore()
const { t } = useI18n()
const tone = useThemeTone()
const { lookOf } = useSceneLook()
const { colorOf, runConditionOf, runGroupOf } = useRunGroups()
const look = computed(() => lookOf(props.beat))
const condition = computed(() => (runGroupOf(props.beat) === 'maybe' ? runConditionOf(props.beat) || t('dashboardBoards.cards.nextSession.maybeShort') : ''))
const where = computed(() => (samePlace(props.beat.location_name ?? '', look.value.title) ? '' : props.beat.location_name ?? ''))
const played = computed(() => props.beat.status === 'played')
</script>

<style scoped>
.run-row {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 52px;
  border-radius: 11px;
}
.run-row:hover,
.run-row:focus-within {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.run-row--next {
  background: color-mix(in srgb, var(--quest) 13%, transparent);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--quest) 55%, transparent);
}
.run-row--skipped .run-row__open {
  opacity: 0.45;
}
.run-row--skipped b {
  text-decoration: line-through;
}
.run-row__open {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 11px;
  min-width: 0;
  min-height: 52px;
  padding: 5px 8px;
  text-align: left;
}
.run-row__pic {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 56px;
  height: 40px;
  border: 1.5px solid var(--quest);
  border-radius: 9px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.run-row__pic img {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 7px;
}
.run-row__n {
  position: absolute;
  top: -6px;
  left: -6px;
  display: grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  border-radius: 10px;
  font-size: 0.6875rem;
  font-weight: 800;
  color: rgb(var(--v-theme-surface));
  background: var(--quest);
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface));
}
.run-row__text {
  flex: 1;
  min-width: 0;
  line-height: 1.22;
}
.run-row__text b {
  display: block;
  font-size: 0.8125rem;
}
.run-row__sub {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.run-row__text small {
  display: block;
  min-width: 0;
  overflow: hidden;
  font-size: 0.75rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.run-row__text small .v-icon {
  margin-right: 3px;
}
.run-row__if {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  min-width: 0;
  height: 19px;
  padding: 0 8px;
  overflow: hidden;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
  color: color-mix(in srgb, var(--if) 75%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--if) 20%, transparent);
}
.run-row--maybe .run-row__pic {
  border-style: dashed;
}
.run-row__faces {
  display: flex;
}
.run-row__faces img {
  width: 28px;
  height: 28px;
  object-fit: cover;
  object-position: top;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 50%;
}
.run-row__faces img + img {
  margin-left: -10px;
}
/* Skip and played: always there for the next scene, over the faces on hover for the rest */
.run-row__do {
  position: absolute;
  right: 4px;
  display: flex;
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  opacity: 0;
}
.run-row--next .run-row__do {
  position: static;
  padding-right: 4px;
  background: none;
}
.run-row:hover .run-row__do,
.run-row:focus-within .run-row__do,
.run-row--next .run-row__do {
  opacity: 1;
}
.run-row__do button {
  display: grid;
  place-items: center;
  width: 32px;
  height: 36px;
  border-radius: 8px;
}
.run-row__do button:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.run-row__check {
  color: rgb(var(--v-theme-success));
}
.run-row--big {
  min-height: 80px;
  border-radius: 14px;
  background: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 5%, rgb(var(--v-theme-background)));
}
.run-row--big:hover,
.run-row--big:focus-within {
  background: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 9%, rgb(var(--v-theme-background)));
}
.run-row--big.run-row--next {
  background: color-mix(in srgb, var(--quest) 16%, rgb(var(--v-theme-background)));
}
.run-row--big .run-row__open {
  gap: 16px;
  min-height: 80px;
  padding: 8px 14px 8px 12px;
}
.run-row--big .run-row__pic {
  width: 94px;
  height: 58px;
  border-width: 2px;
  border-radius: 11px;
}
.run-row--big .run-row__pic img {
  border-radius: 8px;
}
.run-row--big .run-row__n {
  top: -9px;
  left: -9px;
  min-width: 26px;
  height: 26px;
  font-size: 13px;
  border-radius: 13px;
  box-shadow: 0 0 0 3px rgb(var(--v-theme-background));
}
.run-row--big .run-row__text b {
  display: -webkit-box;
  overflow: hidden;
  font-size: 16px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.run-row--big .run-row__sub {
  margin-top: 4px;
}
.run-row--big .run-row__text small {
  font-size: 13px;
}
.run-row--big .run-row__if {
  height: 23px;
  padding: 0 10px;
  font-size: 13px;
  border-radius: 12px;
}
.run-row--big .run-row__faces img {
  width: 36px;
  height: 36px;
}
.run-row--big .run-row__do {
  right: 10px;
  background: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 9%, rgb(var(--v-theme-background)));
}
.run-row--big.run-row--next .run-row__do {
  background: none;
}
@container (max-width: 360px) {
  .run-row__faces {
    display: none;
  }
}
@container (max-width: 250px) {
  .run-row--next .run-row__do {
    position: absolute;
    padding: 0;
    background: rgb(var(--v-theme-surface));
    opacity: 0;
  }
  .run-row--next:hover .run-row__do,
  .run-row--next:focus-within .run-row__do {
    opacity: 1;
  }
}
</style>
