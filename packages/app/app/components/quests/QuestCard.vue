<template>
  <v-card
    class="quest-card"
    :class="{ 'quest-card--highlight': highlight }"
    :style="{ '--quest-color': colorCss(color) }"
    variant="outlined"
    @click="$emit('open', quest)"
  >
    <div class="pa-3">
      <div class="d-flex align-start ga-1">
        <v-icon class="quest-handle text-medium-emphasis mt-1" size="small" @click.stop>mdi-drag-vertical</v-icon>
        <span class="text-body-large font-weight-bold flex-grow-1">{{ quest.name }}</span>
        <v-btn v-if="threads.length" :icon="back ? 'mdi-account-group' : 'mdi-eye-off-outline'" variant="text" size="x-small" :color="back ? 'primary' : undefined" :title="back ? $t('bigWorld.quest.front') : $t('bigWorld.quest.back')" :aria-label="back ? $t('bigWorld.quest.front') : $t('bigWorld.quest.back')" @click.stop="back = !back" />
        <v-btn icon="mdi-pencil" variant="text" size="x-small" :aria-label="$t('common.edit')" @click.stop="$emit('edit', quest)" />
      </div>

      <!-- The other side: what only the DM knows -->
      <div v-if="back" class="behind" @click.stop>
        <div v-for="c in threads" :key="c.id" class="mb-2">
          <div class="d-flex align-center ga-1">
            <v-icon size="16" color="primary">mdi-vector-square</v-icon>
            <strong class="flex-grow-1">{{ c.title }}</strong>
            <span class="text-body-small">{{ store.beatsOf(c.id).filter(b => b.status === 'played').length }}/{{ store.beatsOf(c.id).length }}</span>
          </div>
          <SharedFormattedText v-if="c.notes" :text="c.notes" class="text-body-small" />
          <div v-for="b in nextOf(c.id)" :key="b.id" class="behind__beat" :class="{ 'behind__beat--idea': b.status === 'idea' }">
            <v-icon size="14">{{ BEAT_KIND_ICONS[b.kind] }}</v-icon>{{ b.title }}
          </div>
        </div>
        <SharedEntityLink v-for="g in quest.giver_hidden ? quest.givers : []" :id="g.id" :key="g.id" :type="g.type" :name="g.name" />
      </div>
      <template v-else>

        <div class="d-flex flex-wrap ga-1 mt-1">
          <v-chip v-if="storyline" size="x-small" :color="storylineColor(storyline)" variant="flat">{{ storyline.name }}</v-chip>
          <v-chip v-for="g in quest.giver_hidden ? [] : quest.givers" :key="g.id" size="x-small" variant="tonal" @click.stop>
            <v-icon start size="x-small">mdi-account-voice</v-icon>
            <SharedEntityLink :id="g.id" :type="g.type" :name="g.name" />
          </v-chip>
          <v-chip v-if="quest.giver_hidden" size="x-small" variant="tonal">
            <v-icon start size="x-small">mdi-eye-off</v-icon>{{ $t('quests.giverHiddenShort') }}
          </v-chip>
          <v-chip v-if="quest.location_name" size="x-small" variant="tonal" :color="kindColor('location')" @click.stop>
            <v-icon start size="x-small">mdi-map-marker</v-icon>
            <SharedEntityLink :id="quest.location_id" type="Location" :name="quest.location_name" />
          </v-chip>
        </div>

        <div v-if="quest.objectives.length" class="mt-2">
          <v-progress-linear :model-value="(done / quest.objectives.length) * 100" :color="color" height="6" rounded />
          <div class="text-body-small text-medium-emphasis mt-1">{{ $t('quests.objectivesDone', { done, total: quest.objectives.length }) }}</div>
        </div>
        <div v-if="quest.reward" class="text-body-small mt-1">
          <v-icon size="x-small" class="mr-1">mdi-treasure-chest</v-icon>{{ quest.reward }}
        </div>
      </template>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import { kindColor } from '~/utils/entityColors'
import { BEAT_KIND_ICONS, colorCss, NO_COLOR, storylineColor, type Quest } from '~~/types/story'

/** A quest: what the party knows on the front, its story threads on the back. Click → side panel; pencil → edit. */
const props = defineProps<{ quest: Quest, highlight?: boolean }>()
defineEmits<{ open: [quest: Quest], edit: [quest: Quest] }>()

const store = useStoryBoardStore()
const storyline = computed(() => store.storylines.find(s => s.id === props.quest.storyline_id) ?? null)
const color = computed(() => (storyline.value ? storylineColor(storyline.value) : NO_COLOR))
const done = computed(() => props.quest.objectives.filter(o => o.done).length)
const back = ref(false)
const threads = computed(() => store.clusters.filter(c => c.quest_id === props.quest.id))
const nextOf = (id: number) => store.beatsOf(id).filter(b => b.status !== 'played' && b.status !== 'cut').slice(0, 4)
</script>

<style scoped>
.behind {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(var(--v-theme-primary), 0.1);
}
.behind__beat {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 0;
  font-size: 13px;
  line-height: 1.3;
}
.behind__beat--idea {
  opacity: 0.6;
}
.quest-card {
  border-left: 5px solid var(--quest-color) !important;
}
.quest-card--highlight {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}
.quest-handle {
  cursor: grab;
}
</style>
