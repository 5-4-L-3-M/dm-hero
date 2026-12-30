<template>
  <div class="story-clocks">
    <div class="d-flex align-center flex-wrap ga-2 mb-2">
      <template v-if="!untitled">
        <v-icon size="small" color="warning">mdi-timer-sand</v-icon>
        <span class="text-title-small font-weight-bold">{{ $t('story.clocks.title') }}</span>
      </template>
      <v-chip v-if="!untitled && store.liveClocks.length" size="x-small" color="warning" variant="tonal">{{ store.liveClocks.length }}</v-chip>
      <v-spacer />
      <v-btn v-if="!dense && store.clearedClocks.length" variant="text" size="small" prepend-icon="mdi-history" @click="showCleared = !showCleared">
        {{ $t('story.clocks.cleared', { n: store.clearedClocks.length }) }}
      </v-btn>
      <v-btn v-if="!dense && store.liveClocks.length" variant="text" size="small" prepend-icon="mdi-check-all" @click="clearAll">{{ $t('story.clocks.clearAll') }}</v-btn>
      <v-btn variant="tonal" color="primary" size="small" prepend-icon="mdi-plus" @click="openAdd()">{{ $t('story.clocks.add') }}</v-btn>
    </div>

    <div v-if="!store.liveClocks.length && !dense" class="text-body-small text-medium-emphasis mb-2">{{ $t('story.clocks.empty') }}</div>
    <div v-if="store.liveClocks.length" class="story-clocks__grid" :class="{ 'story-clocks__grid--dense': dense }">
      <StoryClockTile v-for="c in store.liveClocks" :key="c.id" :clock="c" :dense="dense" @edit="openEdit" />
    </div>

    <!-- The rest that's ticking: stories and factions -->
    <div v-for="c in others" :key="c.key" class="ticking">
      <ClockDial :size="c.size" :filled="c.filled" :color="c.filled >= c.size ? 'error' : 'warning'" :diameter="36" @update:filled="c.set" />
      <span class="ticking__name"><b>{{ c.name }}</b><small v-if="c.who">{{ c.who }}</small></span>
    </div>
    <div v-if="everything && loaded && !others.length && !store.liveClocks.length" class="text-body-small text-medium-emphasis">{{ $t('dashboardBoards.cards.clocks.empty') }}</div>

    <!-- Put away after play: nothing is lost, bring any back -->
    <div v-if="showCleared && !dense" class="mt-3">
      <div v-for="c in store.clearedClocks" :key="c.id" class="d-flex align-center ga-2 py-1 cleared-row">
        <ClockDial :size="c.clock_size" :filled="c.clock_filled" color="warning" :diameter="24" readonly />
        <span class="flex-grow-1 text-body-medium">{{ c.label }}</span>
        <span class="text-body-small text-medium-emphasis">{{ c.clock_filled }} / {{ c.clock_size }}</span>
        <v-btn size="small" variant="text" prepend-icon="mdi-restore" @click="store.updateClock(c.id, { cleared: false })">{{ $t('story.run.restore') }}</v-btn>
        <v-btn icon="mdi-delete-outline" size="small" variant="text" :aria-label="$t('common.delete')" @click="store.deleteClock(c.id)" />
      </div>
    </div>

    <StoryClockDialog v-model="dialog" :clock="editing" :beat-id="newBeatId" />

    <v-snackbar v-model="undoOpen" :timeout="8000" location="bottom">
      {{ $t('story.clocks.clearedAll') }}
      <template #actions>
        <v-btn color="primary" variant="text" @click="undoClear">{{ $t('story.run.undo') }}</v-btn>
      </template>
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import ClockDial from './ClockDial.vue'
import StoryClockDialog from './StoryClockDialog.vue'
import StoryClockTile from './StoryClockTile.vue'
import type { StoryClock } from '~~/types/story'

/**
 * Standalone clocks (scene / session timers, no faction): add one fast,
 * tick it during play, clear it afterwards. dense = the dashboard card.
 */
const props = withDefaults(defineProps<{ dense?: boolean, /** The box around it already says Clocks */ untitled?: boolean, /** Also what the stories and factions have running */ everything?: boolean }>(), { dense: false })
const store = useStoryBoardStore()
const campaign = useCampaignStore()
const { stories, factions, loaded } = useTicking(() => campaign.activeCampaignIdNumber, () => props.everything)
const others = computed(() => (props.everything ? [...stories.value, ...factions.value] : []))

const dialog = ref(false)
const editing = ref<StoryClock | null>(null)
const newBeatId = ref<number | null>(null)
const showCleared = ref(false)

/** New clock, optionally tied to a beat */
function openAdd(beatId: number | null = null) {
  editing.value = null
  newBeatId.value = beatId
  dialog.value = true
}
function openEdit(c: StoryClock) {
  editing.value = c
  dialog.value = true
}

// Clear all, with Undo for the ones it just put away
const justCleared = ref<number[]>([])
const undoOpen = ref(false)
async function clearAll() {
  justCleared.value = store.liveClocks.map(c => c.id)
  await store.clearAllClocks()
  undoOpen.value = true
}
async function undoClear() {
  undoOpen.value = false
  await Promise.all(justCleared.value.map(id => store.updateClock(id, { cleared: false })))
  justCleared.value = []
}

defineExpose({ openAdd, openEdit })
</script>

<style scoped>
.story-clocks__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 8px;
}
.story-clocks__grid--dense {
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 6px;
}
.ticking {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
}
.ticking__name {
  display: grid;
  min-width: 0;
  font-size: 14px;
  line-height: 1.3;
}
.ticking__name b {
  font-weight: 600;
}
.ticking__name small {
  font-size: 12.5px;
  opacity: 0.7;
}
.cleared-row {
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08);
}
</style>
