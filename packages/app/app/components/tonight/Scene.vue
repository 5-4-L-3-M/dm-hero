<template>
  <article class="tscene" :class="{ 'tscene--next': upNext, 'tscene--skipped': beat.skipped, 'tscene--open': open }">
    <div class="tscene__row">
      <v-icon class="tscene__drag" size="18">mdi-drag-vertical</v-icon>
      <button type="button" class="bare tscene__main" :aria-expanded="open" @click="open = !open">
        <span class="tscene__num">{{ number }}</span>
        <v-icon size="18" class="tscene__kind">{{ BEAT_KIND_ICONS[beat.kind] }}</v-icon>
        <span class="tscene__title">
          {{ beat.title }}
          <span v-if="!open && who" class="tscene__sub">{{ who }}</span>
        </span>
        <v-icon v-if="warned" size="17" color="#9575cd" :title="$t('bigWorld.reveal.title')">mdi-eye-off</v-icon>
        <span class="tscene__dots"><i v-for="c in mine" :key="c.id" :title="c.first" :style="{ background: c.color }" /></span>
        <ClockDial v-for="c in story.clocksOfBeat(beat.id)" :key="c.id" :size="c.clock_size" :filled="c.clock_filled" :diameter="20" readonly />
      </button>
      <SharedStatusPill dot :model-value="beat.status" :options="looks.beats.value" @update:model-value="$event === 'played' ? emit('played') : story.updateBeat(beat.id, { status: $event as StoryBeat['status'] })" />
      <v-btn :icon="beat.skipped ? 'mdi-restore' : 'mdi-debug-step-over'" size="x-small" variant="text" :title="beat.skipped ? $t('story.run.bringBack') : $t('story.run.skipNow')" @click="story.setSkipped(beat, !beat.skipped)" />
      <v-btn icon="mdi-check" size="x-small" variant="text" color="success" :title="$t('story.run.played')" @click="emit('played')" />
    </div>

    <div v-if="open" class="tscene__body">
      <WorldRevealWarnings :beat-id="beat.id" />
      <v-alert v-if="found.length" density="compact" variant="tonal" color="info" icon="mdi-card-account-details-outline" class="mb-3">
        <div class="d-flex flex-wrap align-center ga-2">
          <span class="flex-grow-1">{{ $t('tonight.scenes.found', { names: found.join(', ') }) }}</span>
          <v-btn size="small" variant="flat" color="info" :loading="moving" @click="toCards">{{ $t('tonight.scenes.move') }}</v-btn>
        </div>
      </v-alert>
      <v-btn v-if="before !== null" size="small" variant="text" prepend-icon="mdi-undo" class="mb-2" @click="putBack">{{ $t('tonight.scenes.putBack') }}</v-btn>

      <SharedFormattedText v-if="beat.body" :text="beat.body" class="tscene__text" />

      <div v-if="people.length" class="tscene__people">
        <SharedPersonCard v-for="p in people" :id="p.id" :key="p.id" :name="p.name" :image="imageOf(p.id)" />
      </div>
      <SharedNotYet v-if="beat.location_id" :entity-id="beat.location_id" class="mb-2" />
      <div class="d-flex flex-wrap align-center ga-1">
        <v-chip v-if="beat.location_name" size="small" variant="tonal" color="success" prepend-icon="mdi-map-marker">
          <SharedEntityLink :id="beat.location_id" type="Location" :name="beat.location_name" />
        </v-chip>
        <v-chip v-for="e in others" :key="e.id" size="small" variant="tonal">
          <SharedEntityLink :id="e.id" :type="e.type" :name="e.name" />
        </v-chip>
        <v-spacer />
        <v-btn size="small" variant="text" prepend-icon="mdi-calendar-remove" @click="emit('takeOff')">{{ $t('tonight.scenes.takeOff') }}</v-btn>
        <v-btn size="small" variant="tonal" prepend-icon="mdi-pencil" @click="emit('edit')">{{ $t('common.edit') }}</v-btn>
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import ClockDial from '~/components/story/ClockDial.vue'
import { cardsFromScene } from '~~/types/cards'
import { BEAT_KIND_ICONS, type StoryBeat } from '~~/types/story'
import { revealWarnings } from '~~/types/bigWorld'

/** A scene: one short row, everything needed to run it when it's open. */
const props = defineProps<{ beat: StoryBeat, number: number, upNext?: boolean }>()
const emit = defineEmits<{ played: [], takeOff: [], edit: [] }>()
const story = useStoryBoardStore()
const cards = useCardsStore()
const looks = useStatusLooks()
const { championsOf } = useChampions()
const store = useTonightStore()
const open = computed({
  get: () => store.openScenes.includes(props.beat.id),
  set: (on) => { store.openScenes = on ? [...store.openScenes, props.beat.id] : store.openScenes.filter(x => x !== props.beat.id) },
})

const world = useWorldStore()
const warned = computed(() => revealWarnings(props.beat.id, world.truths).length > 0)
const people = computed(() => props.beat.entities.filter(e => e.type === 'NPC'))
const others = computed(() => props.beat.entities.filter(e => e.type !== 'NPC' && e.id !== props.beat.location_id))
const mine = computed(() => championsOf(props.beat))
const who = computed(() => {
  const names = people.value.map(p => p.name.split(' ')[0])
  return names.slice(0, 4).join(', ') + (names.length > 4 ? ` +${names.length - 4}` : '')
})
const imageOf = (id: number) => story.entities.find(e => e.id === id)?.image_url

// People spelled out in the scene text: offer to put those lines on their cards
const found = computed(() => (open.value ? cardsFromScene(props.beat.body, people.value, cards.slots).cards.map(c => c.name.split(' ')[0]!) : []))
const moving = ref(false)
const before = ref<string | null>(null)
async function toCards() {
  moving.value = true
  try {
    before.value = props.beat.body
    await $fetch(`/api/cards/scene/${props.beat.id}`, { method: 'POST' })
    await Promise.all([cards.load(story.campaignId, true), story.reload()])
  }
  finally {
    moving.value = false
  }
}
/** The scene text as it was; the cards keep what they got */
async function putBack() {
  const text = before.value
  before.value = null
  await story.updateBeat(props.beat.id, { body: text })
}
</script>

<style scoped>
.tscene {
  margin-bottom: 3px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.035);
}
.tscene--next {
  background: rgba(var(--v-theme-primary), 0.13);
}
.tscene--open {
  margin-bottom: 8px;
  outline: 1px solid rgba(var(--v-theme-on-surface), 0.16);
}
.tscene--skipped .tscene__main {
  opacity: 0.45;
}
.tscene__row {
  display: flex;
  align-items: center;
  padding-right: 4px;
}
.tscene__drag {
  cursor: grab;
  opacity: 0.3;
}
.tscene__row:hover .tscene__drag {
  opacity: 0.8;
}
.tscene__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 7px 4px;
  text-align: left;
  cursor: pointer;
}
.tscene__num {
  min-width: 18px;
  text-align: right;
  font-weight: 700;
  opacity: 0.5;
}
.tscene__kind {
  opacity: 0.65;
}
.tscene__title {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  line-height: 1.3;
}
.tscene__sub {
  display: block;
  font-size: 12px;
  font-weight: 400;
  opacity: 0.65;
}
.tscene__dots {
  display: flex;
  gap: 3px;
}
.tscene__dots i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.tscene__body {
  padding: 4px 12px 12px;
}
.tscene__text {
  max-width: 78ch;
  font-size: 15px;
  line-height: 1.5;
}
.tscene__people {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  align-items: start;
  gap: 8px;
  margin: 10px 0;
}
</style>
