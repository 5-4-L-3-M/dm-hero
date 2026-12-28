<template>
  <div class="scene" :style="{ '--quest': color }">
    <div class="scene__nav">
      <v-btn v-if="!alone" size="small" variant="text" prepend-icon="mdi-arrow-left" @click="$emit('back')">{{ $t('dashboardBoards.cards.nextSession.runSheet') }}</v-btn>
      <v-spacer />
      <v-btn v-if="side" icon="mdi-dock-right" size="small" variant="text" :title="$t('dashboardBoards.cards.nextSession.openSide')" :aria-label="$t('dashboardBoards.cards.nextSession.openSide')" @click="$emit('side')" />
      <v-btn icon="mdi-chevron-left" size="small" variant="text" :disabled="!before" :title="before?.title" :aria-label="$t('dashboardBoards.cards.nextSession.before')" @click="$emit('go', before!.id)" />
      <v-btn icon="mdi-chevron-right" size="small" variant="text" :disabled="!after" :title="after?.title" :aria-label="$t('dashboardBoards.cards.nextSession.after')" @click="$emit('go', after!.id)" />
    </div>

    <header class="hero" :class="{ 'hero--pic': look.image }">
      <img v-if="look.image" :src="`/uploads/${look.image}`" alt="" />
      <div class="hero__text">
        <StoryKind :kind="beat.kind" class="hero__kind" />
        <span v-if="quest" class="hero__quest"><v-icon size="15">mdi-script-text</v-icon>{{ quest }}</span>
        <h3 :title="beat.title">{{ look.title }}</h3>
        <span v-if="where || note || when" class="hero__sub">
          <SharedEntityLink v-if="where" :id="beat.location_id" type="Location" :name="where" />
          <span v-if="note">{{ note }}</span>
          <span v-if="when"><v-icon size="14">mdi-flash</v-icon>{{ when }}</span>
        </span>
      </div>
      <div class="hero__do">
        <v-btn :icon="beat.skipped ? 'mdi-restore' : 'mdi-debug-step-over'" size="small" variant="text" :title="beat.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow')" @click="story.setSkipped(beat, !beat.skipped)" />
        <v-btn v-if="beat.status !== 'played'" icon="mdi-check" size="small" variant="text" color="success" :title="$t('dashboardBoards.cards.nextSession.markPlayed')" @click="$emit('played')" />
        <v-btn icon="mdi-pencil" size="small" variant="text" :title="$t('common.edit')" @click="editing = true" />
      </div>
    </header>

    <!-- Its part of the run sheet; a maybe also says what has to happen first -->
    <div v-if="beat.tray_order !== null" class="part">
      <span class="part__pick" role="group" :aria-label="$t('dashboardBoards.cards.nextSession.moveTo')">
        <button v-for="g in RUN_GROUPS" :key="g" type="button" class="bare" :class="{ on: group === g }" :style="{ '--part': colorOf(g) }" :aria-pressed="group === g" @click="moveTo(beat, g)">
          <v-icon size="16">{{ RUN_GROUP_LOOK[g].icon }}</v-icon><span>{{ $t(`dashboardBoards.cards.nextSession.groups.${g}`) }}</span>
        </button>
      </span>
      <input v-if="group === 'maybe'" :key="beat.id" class="bare part__if" :value="runConditionOf(beat)" :placeholder="$t('dashboardBoards.cards.nextSession.ifPlaceholder')" :aria-label="$t('dashboardBoards.cards.nextSession.ifLabel')" :title="$t('dashboardBoards.cards.nextSession.ifLabel')" @change="saveIf" @keydown.enter="($event.target as HTMLInputElement).blur()" />
    </div>

    <WorldRevealWarnings :beat-id="beat.id" />
    <SharedFormattedText v-if="beat.body" :key="beat.id" :text="beat.body" :cast="beat.entities" class="scene__text" />

    <ChampionsCluesHere :beat-id="beat.id" :entity-id="beat.location_id" />

    <!-- Tied to the scene but not named in the notes -->
    <div v-if="people.length" class="scene__faces">
      <SharedFace v-for="p in people" :id="p.id" :key="p.id" :name="p.name" :type="p.type" :image="story.entityById(p.id)?.image_url" :size="52" />
    </div>
    <div v-if="things.length" class="scene__things">
      <SharedEntityLink v-for="e in things" :id="e.id" :key="e.id" pill :type="e.type" :name="e.name" />
    </div>
    <StoryLeadsTo :id="beat.id" kind="beat" />
    <StoryBeatDialog v-model="editing" :beat="beat" />
  </div>
</template>

<script setup lang="ts">
import StoryBeatDialog from '~/components/story/StoryBeatDialog.vue'
import { samePlace, sceneTitle } from '~/utils/sceneHeadings'
import { RUN_GROUP_LOOK } from '~/utils/runGroups'
import { firstName } from '~~/types/names'
import { RUN_GROUPS, type StoryBeat } from '~~/types/story'

/** One scene to run from: its place, its notes in sections, and who else is around. */
const props = defineProps<{ beat: StoryBeat, quest?: string | null, color: string, before?: StoryBeat | null, after?: StoryBeat | null, /** Not opened from the run sheet: no way back to it */ alone?: boolean, /** On a card: offers the side tab too */ side?: boolean }>()
defineEmits<{ back: [], side: [], go: [id: number], played: [] }>()
const story = useStoryBoardStore()
const { lookOf } = useSceneLook()
const { colorOf, runConditionOf, moveTo, runGroupOf } = useRunGroups()
const group = computed(() => runGroupOf(props.beat))
function saveIf(e: Event) {
  story.updateBeat(props.beat.id, { run_if: (e.target as HTMLInputElement).value.trim() || null })
}
const look = computed(() => lookOf(props.beat))
const editing = ref(false)
// The place, unless the title says it already, and what the title had in brackets
const where = computed(() => (samePlace(props.beat.location_name ?? '', look.value.title) ? '' : props.beat.location_name ?? ''))
const note = computed(() => sceneTitle(props.beat.title).note)
const when = computed(() => [props.beat.trigger_location_id === props.beat.location_id ? null : props.beat.trigger_location_name, props.beat.trigger_npc_name, props.beat.trigger_note].filter(Boolean).join(' · '))
const unnamed = computed(() => props.beat.entities.filter(e => e.id !== props.beat.location_id && !(props.beat.body ?? '').toLowerCase().includes(firstName(e.name).toLowerCase())))
const people = computed(() => unnamed.value.filter(e => e.type === 'NPC' || e.type === 'Player'))
const things = computed(() => unnamed.value.filter(e => e.type !== 'NPC' && e.type !== 'Player'))
</script>

<style scoped>
.part {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.part__pick {
  display: flex;
  max-width: 100%;
  border-radius: 10px;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.part__pick button {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}
.part__pick .v-icon {
  color: var(--part);
}
.part__pick button:hover {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.part__pick .on {
  background: color-mix(in srgb, var(--part) 28%, transparent);
}
.part__if {
  flex: 1 1 130px;
  min-width: 0;
  height: 32px;
  padding: 0 12px;
  border-radius: 10px;
  font-size: 0.8125rem;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.part__if:focus {
  outline: 2px solid rgb(var(--v-theme-primary));
}
.scene__nav {
  display: flex;
  align-items: center;
  margin: 0 0 6px -8px;
}
.hero {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 4px 12px;
  margin-bottom: 12px;
  padding: 12px 8px 8px 16px;
  overflow: hidden;
  border-radius: 14px;
  background: color-mix(in srgb, var(--quest) 12%, transparent);
}
.hero--pic {
  min-height: 170px;
  color: #fff;
  background: #000;
}
.hero--pic::after {
  position: absolute;
  inset: 0;
  content: '';
  background: linear-gradient(transparent 5%, rgba(8, 8, 14, 0.55) 45%, rgba(8, 8, 14, 0.88));
}
.hero img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.hero__text,
.hero__do {
  position: relative;
  z-index: 1;
}
.hero__text {
  flex: 1 1 200px;
  min-width: 0;
  padding-bottom: 6px;
}
.hero__do {
  display: flex;
  margin-left: auto;
}
.hero__quest {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: var(--quest);
}
.hero h3 {
  font-size: 1.25rem;
  line-height: 1.25;
}
.hero__sub {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  font-size: 0.8125rem;
}
.hero--pic .hero__sub :deep(a) {
  color: inherit;
}
.scene__text {
  font-size: 0.9375rem;
  line-height: 1.5;
}
.scene__faces,
.scene__things {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 14px;
}
.scene__things {
  gap: 6px;
}
</style>
