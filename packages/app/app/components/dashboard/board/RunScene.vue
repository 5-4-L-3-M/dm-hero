<template>
  <div class="scene" :style="{ '--quest': color }">
    <div class="scene__nav">
      <v-btn v-if="!alone" size="small" variant="text" prepend-icon="mdi-arrow-left" @click="$emit('back')">{{ $t('dashboardBoards.cards.nextSession.runSheet') }}</v-btn>
      <v-spacer />
      <v-btn icon="mdi-chevron-left" size="small" variant="text" :disabled="!before" :title="before?.title" :aria-label="$t('dashboardBoards.cards.nextSession.before')" @click="$emit('go', before!.id)" />
      <v-btn icon="mdi-chevron-right" size="small" variant="text" :disabled="!after" :title="after?.title" :aria-label="$t('dashboardBoards.cards.nextSession.after')" @click="$emit('go', after!.id)" />
    </div>

    <header class="hero" :class="{ 'hero--pic': look.image }">
      <img v-if="look.image" :src="`/uploads/${look.image}`" alt="" />
      <div class="hero__text">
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

    <WorldRevealWarnings :beat-id="beat.id" />
    <SharedFormattedText v-if="beat.body" :key="beat.id" :text="beat.body" :cast="beat.entities" class="scene__text" />

    <!-- Tied to the scene but not named in the notes -->
    <div v-if="people.length" class="scene__faces">
      <SharedFace v-for="p in people" :id="p.id" :key="p.id" :name="p.name" :type="p.type" :image="story.entityById(p.id)?.image_url" :size="52" />
    </div>
    <div v-if="things.length" class="scene__things">
      <SharedEntityLink v-for="e in things" :id="e.id" :key="e.id" :type="e.type" :name="e.name" />
    </div>
    <StoryBeatDialog v-model="editing" :beat="beat" />
  </div>
</template>

<script setup lang="ts">
import StoryBeatDialog from '~/components/story/StoryBeatDialog.vue'
import { samePlace, sceneTitle } from '~/utils/sceneHeadings'
import { firstName } from '~~/types/names'
import type { StoryBeat } from '~~/types/story'

/** One scene to run from: its place, its notes in sections, and who else is around. */
const props = defineProps<{ beat: StoryBeat, quest?: string | null, color: string, before?: StoryBeat | null, after?: StoryBeat | null, /** Not opened from the run sheet: no way back to it */ alone?: boolean }>()
defineEmits<{ back: [], go: [id: number], played: [] }>()
const story = useStoryBoardStore()
const { lookOf } = useSceneLook()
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
.scene__nav {
  display: flex;
  align-items: center;
  margin: 0 -8px 6px;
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
  font-size: 0.875rem;
}
</style>
