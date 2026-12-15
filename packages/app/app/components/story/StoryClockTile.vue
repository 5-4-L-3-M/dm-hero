<template>
  <div class="clock-tile" :class="{ 'clock-tile--dense': dense, 'clock-tile--full': full }">
    <!-- Name on its own line, full width, so it never gets squeezed -->
    <div class="clock-tile__label" :title="clock.note ?? undefined">{{ clock.label }}</div>
    <div class="clock-tile__row">
      <ClockDial :size="clock.clock_size" :filled="clock.clock_filled" :color="full ? 'error' : 'warning'" :diameter="dense ? 40 : 52" @update:filled="store.updateClock(clock.id, { clock_filled: $event })" />
      <div class="clock-tile__meta">
        <v-chip size="x-small" :color="full ? 'error' : undefined" :variant="full ? 'flat' : 'tonal'">
          {{ full ? $t('story.clocks.full') : `${clock.clock_filled} / ${clock.clock_size}` }}
        </v-chip>
        <div v-if="showBeat && beatTitle" class="clock-tile__beat text-body-small text-medium-emphasis" :title="beatTitle">
          <v-icon size="x-small" class="mr-1">mdi-link-variant</v-icon>{{ beatTitle }}
        </div>
      </div>
      <div class="clock-tile__btns">
        <v-btn icon variant="text" size="small" :disabled="clock.clock_filled <= 0" :aria-label="$t('story.clocks.back')" @click="store.tickClock(clock.id, -1)">
          <v-icon>mdi-minus</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t('story.clocks.back') }}</v-tooltip>
        </v-btn>
        <v-btn icon variant="tonal" size="small" color="warning" :disabled="full" :aria-label="$t('story.clocks.tick')" @click="store.tickClock(clock.id, 1)">
          <v-icon>mdi-plus</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t('story.clocks.tick') }}</v-tooltip>
        </v-btn>
        <v-menu location="bottom end">
          <template #activator="{ props: menu }">
            <v-btn icon="mdi-dots-vertical" variant="text" size="small" v-bind="menu" :aria-label="$t('common.edit')" />
          </template>
          <v-list density="compact">
            <v-list-item prepend-icon="mdi-pencil" :title="$t('common.edit')" @click="$emit('edit', clock)" />
            <v-list-item prepend-icon="mdi-restore" :title="$t('story.clocks.reset')" @click="store.updateClock(clock.id, { clock_filled: 0 })" />
            <v-list-item prepend-icon="mdi-check-circle-outline" :title="$t('story.clocks.clear')" @click="store.updateClock(clock.id, { cleared: true })" />
          </v-list>
        </v-menu>
      </div>
    </div>
    <div v-if="clock.note && !dense" class="clock-tile__note text-body-small text-medium-emphasis">{{ clock.note }}</div>
  </div>
</template>

<script setup lang="ts">
import ClockDial from './ClockDial.vue'
import type { StoryClock } from '~~/types/story'

/** One running standalone clock: click a segment or use − / + to tick it. */
const props = withDefaults(defineProps<{ clock: StoryClock, dense?: boolean, showBeat?: boolean }>(), { dense: false, showBeat: true })
defineEmits<{ edit: [clock: StoryClock] }>()
const store = useStoryBoardStore()

const full = computed(() => props.clock.clock_filled >= props.clock.clock_size)
/** The beat's current title (it may have been renamed since) */
const beatTitle = computed(() => (props.clock.beat_id ? store.board?.beats.find(b => b.id === props.clock.beat_id)?.title ?? props.clock.beat_title : null))
</script>

<style scoped>
.clock-tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 8px 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  background: rgb(var(--v-theme-surface));
  min-width: 0;
}
.clock-tile--dense {
  gap: 4px;
  padding: 6px 6px 6px 8px;
}
.clock-tile--full {
  border-color: rgb(var(--v-theme-error));
}
.clock-tile__label {
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: break-word;
}
.clock-tile__row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.clock-tile__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}
.clock-tile__beat {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 100%;
  line-height: 1.3;
}
.clock-tile__note {
  overflow-wrap: anywhere;
}
.clock-tile__btns {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
</style>
