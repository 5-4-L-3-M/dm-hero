<template>
  <article class="ev" :style="{ '--ev': tone(look.color) }">
    <!-- Reading -->
    <template v-if="!form">
      <header class="ev__head">
        <span class="ev__pic"><v-icon size="22">{{ look.icon }}</v-icon></span>
        <div class="ev__top">
          <h3 class="ev__title">{{ event!.title }}</h3>
          <div class="ev__facts">
            <span class="ev__type">{{ $t(`calendar.eventTypes.${event!.event_type}`) }}</span>
            <span>{{ dateText }}</span>
            <span v-if="event!.is_recurring"><v-icon size="13">mdi-sync</v-icon> {{ $t('calendar.isRecurring') }}</span>
          </div>
        </div>
        <button type="button" class="bare ev__btn" :aria-label="$t('common.edit')" @click="edit"><v-icon size="18">mdi-pencil</v-icon></button>
        <button v-if="closable" type="button" class="bare ev__btn" :aria-label="$t('common.close')" @click="$emit('close')"><v-icon size="18">mdi-close</v-icon></button>
      </header>
      <SharedFormattedText v-if="event!.description" :text="event!.description" class="ev__text" />
      <CalendarEventPeople v-if="event!.linked_entities?.length" :people="event!.linked_entities" />
    </template>

    <!-- Editing, in the same card -->
    <form v-else @submit.prevent="save">
      <div class="ev__types" role="radiogroup" :aria-label="$t('calendar.eventType')">
        <button v-for="(l, key) in EVENT_LOOKS" :key="key" type="button" role="radio" :aria-checked="form.eventType === key" class="bare ev__pick" :class="{ 'ev__pick--on': form.eventType === key }" :style="{ '--ev': tone(l.color) }" @click="form.eventType = String(key)">
          <v-icon size="19">{{ l.icon }}</v-icon>
          <v-tooltip activator="parent" location="top">{{ $t(`calendar.eventTypes.${key}`) }}</v-tooltip>
        </button>
      </div>
      <v-text-field v-model="form.title" :label="$t('calendar.eventTitle')" density="compact" variant="outlined" hide-details autofocus class="mb-3" />
      <v-textarea v-model="form.description" :label="$t('calendar.eventDescription')" density="compact" variant="outlined" hide-details rows="3" auto-grow max-rows="10" class="mb-3" />
      <div class="ev__date">
        <v-text-field v-model.number="form.day" :label="$t('calendar.day')" type="number" min="1" density="compact" variant="outlined" hide-details />
        <v-select v-model="form.month" :label="$t('calendar.month')" :items="monthOptions" density="compact" variant="outlined" hide-details />
        <v-text-field v-model.number="form.year" :label="$t('calendar.year')" type="number" density="compact" variant="outlined" hide-details :disabled="form.isRecurring" />
      </div>
      <v-checkbox v-model="form.isRecurring" :label="$t('calendar.isRecurring')" density="compact" color="primary" hide-details class="mb-1" />
      <v-autocomplete v-model="form.entityIds" :label="$t('calendar.linkedEntities')" :items="entities" item-title="name" item-value="id" density="compact" variant="outlined" multiple chips closable-chips hide-details class="mb-3">
        <template #item="{ props: itemProps, item }">
          <v-list-item v-bind="itemProps">
            <template #prepend><SharedEntityIcon :id="item.id" :type="item.type" size="18" /></template>
          </v-list-item>
        </template>
      </v-autocomplete>
      <div class="d-flex align-center ga-2">
        <v-btn v-if="event" size="small" variant="text" color="error" :loading="busy && sure" @click="remove">{{ sure ? $t('calendar.deleteSure') : $t('common.delete') }}</v-btn>
        <v-spacer />
        <v-btn size="small" variant="text" @click="cancel">{{ $t('common.cancel') }}</v-btn>
        <v-btn size="small" variant="flat" color="primary" type="submit" :loading="busy && !sure" :disabled="!form.title.trim() || !form.day">{{ $t('common.save') }}</v-btn>
      </div>
      <p v-if="failed" class="text-body-small text-error mt-2 mb-0">{{ failed }}</p>
    </form>
  </article>
</template>

<script setup lang="ts">
import { EVENT_LOOKS, eventLook, type CalendarEvent, type EventDraft } from '~/utils/calendarEvents'

/** One calendar event: read it first, the pencil turns the same card into the editor. Without an event it makes a new one. */
const props = defineProps<{ event?: CalendarEvent | null, draft?: EventDraft | null, campaignId: number, monthOptions: { title: string, value: number }[], closable?: boolean }>()
const emit = defineEmits<{ saved: [], close: [], editing: [on: boolean] }>()
const story = useStoryBoardStore()
const tone = useThemeTone()

interface EventForm { title: string, description: string, eventType: string, day: number, month: number, year: number, isRecurring: boolean, entityIds: number[] }
const form = ref<EventForm | null>(props.event ? null : { title: '', description: '', eventType: 'custom', day: props.draft?.day ?? 1, month: props.draft?.month ?? 1, year: props.draft?.year ?? 1, isRecurring: false, entityIds: [] })
const look = computed(() => eventLook(form.value ? { event_type: form.value.eventType, color: props.event?.event_type === form.value.eventType ? props.event.color : null } : props.event!))
const dateText = computed(() => {
  const e = props.event!
  return [e.day, props.monthOptions[e.month - 1]?.title, e.is_recurring ? null : e.year].filter(Boolean).join(' ')
})
const entities = computed(() => [...story.entities].sort((a, b) => a.name.localeCompare(b.name)))

function edit() {
  const e = props.event!
  form.value = {
    title: e.title,
    description: e.description ?? '',
    eventType: e.event_type,
    day: e.day,
    month: e.month,
    year: e.year ?? props.draft?.year ?? 1,
    isRecurring: !!e.is_recurring,
    entityIds: (e.linked_entities ?? []).filter(l => !l.entity_deleted).map(l => l.entity_id),
  }
  emit('editing', true)
}
function cancel() {
  sure.value = false
  failed.value = ''
  if (!props.event) return emit('close')
  form.value = null
  emit('editing', false)
}

const busy = ref(false)
const failed = ref('')
async function run(work: () => Promise<unknown>) {
  busy.value = true
  failed.value = ''
  try {
    await work()
    return true
  }
  catch (e) {
    failed.value = e instanceof Error ? e.message : String(e)
    return false
  }
  finally {
    busy.value = false
  }
}
async function save() {
  const f = form.value!
  const body = { ...f, title: f.title.trim(), year: f.isRecurring ? null : f.year }
  const url: string = props.event ? `/api/calendar/events/${props.event.id}` : '/api/calendar/events'
  const ok = await run(() => $fetch<unknown>(url, props.event ? { method: 'PATCH', body } : { method: 'POST', body: { campaignId: props.campaignId, ...body } }))
  if (!ok) return
  emit('saved')
  if (props.event) cancel()
  else emit('close')
}
/** The first click asks, the second one does it */
const sure = ref(false)
async function remove() {
  if (!sure.value) {
    sure.value = true
    return
  }
  if (!await run(() => $fetch<unknown>(`/api/calendar/events/${props.event!.id}` as string, { method: 'DELETE' }))) return
  emit('close')
  emit('saved')
}
</script>

<style scoped>
.ev {
  padding: 12px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--ev) 7%, rgb(var(--v-theme-surface)));
  border: 1px solid color-mix(in srgb, var(--ev) 35%, transparent);
}
.ev__head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.ev__pic {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 10px;
  color: var(--ev);
  background: color-mix(in srgb, var(--ev) 18%, transparent);
}
.ev__top {
  flex: 1;
  min-width: 0;
}
.ev__title {
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.3;
}
.ev__facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.ev__type {
  font-weight: 700;
  color: var(--ev);
}
.ev__btn {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
.ev__btn:hover,
.ev__btn:focus-visible {
  color: var(--ev);
  background: color-mix(in srgb, var(--ev) 14%, transparent);
}
.ev__text {
  margin-top: 10px;
  font-size: 0.875rem;
}
.ev__types {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 12px;
}
.ev__pick {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  color: rgba(var(--v-theme-on-surface), 0.5);
}
.ev__pick:hover {
  color: var(--ev);
}
.ev__pick--on {
  color: var(--ev);
  background: color-mix(in srgb, var(--ev) 20%, transparent);
  box-shadow: inset 0 0 0 1px var(--ev);
}
.ev__date {
  display: grid;
  grid-template-columns: 72px 1fr 92px;
  gap: 8px;
}
</style>
