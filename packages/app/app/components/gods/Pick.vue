<template>
  <div class="gpick">
    <!-- A click in here must not close the menu around it -->
    <div v-if="long" class="gpick__find" @click.stop>
      <v-text-field v-model="search" :placeholder="$t('gods.find')" prepend-inner-icon="mdi-magnify" density="compact" variant="solo-filled" flat hide-details clearable autofocus rounded="pill" @keydown.stop @keydown.enter="only" />
    </div>
    <slot name="first" />
    <!-- As tall as the whole list, so nothing jumps while typing -->
    <div ref="rows" class="gpick__list" :style="{ height: long ? 'min(360px, 48vh)' : undefined }">
      <component :is="$slots.default ? 'div' : 'button'" v-for="g in shown" :key="g.id" :type="$slots.default ? undefined : 'button'" class="bare gpick__one" :class="{ 'gpick__one--row': !$slots.default, 'gpick__one--on': g.id === current }" :aria-pressed="$slots.default ? undefined : g.id === current" :style="{ '--god': tone(g.color) }" @click="$slots.default || $emit('pick', g)">
        <GodsSymbol :god="g" :size="28" lit /><span class="gpick__name">{{ g.name }}</span>
        <slot :god="g" />
      </component>
      <p v-if="!shown.length" class="gpick__none">{{ $t('listBar.none') }}</p>
    </div>
    <slot name="last" />
  </div>
</template>

<script setup lang="ts">
import type { God } from '~~/types/champions'
import { finds } from '~~/types/sorting'

/** Choose a god: A to Z, with a search once there are many. Without a slot a whole row is the choice; with one, the slot holds the choices. */
const props = defineProps<{ gods: God[], current?: number | null }>()
defineEmits<{ pick: [god: God] }>()
const tone = useThemeTone()
const slots = useSlots()

const search = ref('')
const long = computed(() => props.gods.length >= 8)
const shown = computed(() => props.gods.filter(g => finds(`${g.name} ${g.domain}`, search.value)))
const rows = ref<HTMLElement | null>(null)
/** Enter takes the one that is left, by its own click, so the menu closes like it does with the mouse */
function only() {
  if (!slots.default && search.value?.trim() && shown.value.length === 1) rows.value?.querySelector<HTMLElement>('.gpick__one')?.click()
}
</script>

<style scoped>
.gpick {
  width: 340px;
  max-width: 100%;
}
.gpick__find {
  margin-bottom: 8px;
}
.gpick__list {
  overflow-y: auto;
}
.gpick__one {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 3px 4px;
  text-align: left;
  border-radius: 10px;
}
.gpick__one--row {
  padding: 6px;
  cursor: pointer;
}
.gpick__one--row:hover,
.gpick__one--row:focus-visible {
  background: color-mix(in srgb, var(--god) 18%, transparent);
}
.gpick__one--on {
  background: color-mix(in srgb, var(--god) 30%, transparent);
}
.gpick__name {
  flex: 1;
  min-width: 0;
  margin: 0 8px;
  font-size: 14px;
}
.gpick__none {
  padding: 12px 8px;
  margin: 0;
  font-size: 14px;
  opacity: 0.75;
}
</style>
