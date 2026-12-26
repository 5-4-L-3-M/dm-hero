<template>
  <v-dialog :model-value="modelValue" max-width="520" @update:model-value="$emit('update:modelValue', $event)">
    <EditShell v-model:name="form.label" :name-placeholder="$t('story.clocks.label')" icon="mdi-timer-sand" icon-color="primary" @close="$emit('update:modelValue', false)" @enter="save">
      <EditPick v-model="form.clock_size" :options="CLOCK_SIZES.map(s => ({ value: s, label: String(s) }))" :label="$t('story.agenda.clockSize')">
        <template #icon="{ option }"><StoryClockDial :size="option.value" :filled="0" :diameter="30" readonly /></template>
      </EditPick>
      <v-autocomplete v-model="form.beat_id" :items="beatOptions" :label="$t('story.clocks.beat')" prepend-inner-icon="mdi-link-variant" clearable variant="outlined" density="comfortable" hide-details class="my-3">
        <v-tooltip activator="parent" location="top" max-width="280">{{ $t('story.clocks.beatHint') }}</v-tooltip>
      </v-autocomplete>
      <v-text-field v-model="form.note" :label="$t('story.clocks.note')" :placeholder="$t('story.clocks.notePlaceholder')" variant="outlined" density="comfortable" hide-details @keydown.enter="save" />

      <template #footer>
        <v-btn v-if="clock" color="error" variant="text" prepend-icon="mdi-delete-outline" @click="remove">{{ $t('common.delete') }}</v-btn>
        <v-spacer />
        <v-btn variant="text" @click="$emit('update:modelValue', false)">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :disabled="!form.label.trim()" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
      </template>
    </EditShell>
  </v-dialog>
</template>

<script setup lang="ts">
import { CLOCK_SIZES, type StoryClock } from '~~/types/story'

/** Add or edit a standalone clock (no faction). New clocks can start tied to a beat. */
const props = defineProps<{ modelValue: boolean, clock?: StoryClock | null, beatId?: number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const store = useStoryBoardStore()
const { t } = useI18n()

const form = ref({ label: '', clock_size: 6, beat_id: null as number | null, note: '' })
const saving = ref(false)

watch(() => props.modelValue, (open) => {
  if (!open) return
  const c = props.clock
  form.value = c
    ? { label: c.label, clock_size: c.clock_size, beat_id: c.beat_id, note: c.note ?? '' }
    : { label: '', clock_size: 6, beat_id: props.beatId ?? null, note: '' }
})

/** Next-session beats first (in tray order), then the rest of the board */
const beatOptions = computed(() => {
  const tray = store.tray.map(b => ({ title: b.title, value: b.id, props: { subtitle: t('story.clocks.inTray') } }))
  const inTray = new Set(store.tray.map(b => b.id))
  const rest = store.beats.filter(b => !inTray.has(b.id) && b.status !== 'played' && b.status !== 'cut').map(b => ({ title: b.title, value: b.id }))
  return [...tray, ...rest]
})

async function save() {
  if (!form.value.label.trim() || saving.value) return
  saving.value = true
  try {
    const data = { label: form.value.label.trim(), clock_size: form.value.clock_size, beat_id: form.value.beat_id ?? null, note: form.value.note.trim() || null }
    if (props.clock) await store.updateClock(props.clock.id, data)
    else await store.addClock(data)
    emit('update:modelValue', false)
  }
  finally {
    saving.value = false
  }
}

async function remove() {
  if (!props.clock) return
  await store.deleteClock(props.clock.id)
  emit('update:modelValue', false)
}
</script>
