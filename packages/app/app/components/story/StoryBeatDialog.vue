<template>
  <v-dialog :model-value="modelValue" v-bind="dockAttrs" @click:outside="dockOutside" @update:model-value="v => dockAccept(v) && $emit('update:modelValue', v)">
    <EditShell v-model:name="form.title" :name-placeholder="$t('story.beat.new')" :icon="BEAT_KIND_ICONS[form.kind]" :icon-color="tone(BEAT_KIND_COLORS[form.kind])" @close="$emit('update:modelValue', false)">
      <EditPick v-model="form.kind" :options="kinds" :label="$t('story.beat.kind')" pills />
      <EditPick v-model="form.status" :options="statuses" :label="$t('story.beat.status')" class="mt-3" />
      <SharedTextArea v-model="form.body" :label="$t('story.beat.body')" variant="outlined" rows="5" auto-grow hide-details class="mt-3" />

      <EditSection :title="$t('edit.whosIn')">
        <EditFaces v-model="form.entity_ids" :items="store.entities" :label="$t('story.beat.entities')" />
      </EditSection>

      <EditSection :title="$t('edit.storyAndPlace')" class="edit-rest">
        <v-select v-model="form.cluster_id" :items="clusterOptions" :label="$t('story.beat.cluster')" variant="outlined" density="comfortable" hide-details />
        <EditEntityPick v-model="form.location_id" :items="places" :label="$t('story.beat.location')" icon="mdi-map-marker" color="#4fb286" create-type="Location" />
        <v-switch v-model="form.in_tray" :label="$t('story.tray.inTray')" color="primary" density="comfortable" hide-details class="ml-1" />
        <v-select v-model="form.played_session_id" :items="sessionOptions" :label="$t('story.beat.playedIn')" clearable variant="outlined" density="comfortable" hide-details />
      </EditSection>
      <StoryLeadsTo v-if="beat" :id="beat.id" kind="beat" always class="mt-4" />

      <!-- Fires when: the board marks it "armed" once the party is at (or near) the place -->
      <EditFold icon="mdi-lightning-bolt" color="#e0a23c" :title="$t('story.trigger.title')" :peek="triggerPeek || $t('edit.none')" class="mt-4">
        <EditEntityPick v-model="form.trigger_location_id" :items="places" :label="$t('story.trigger.place')" icon="mdi-map-marker" color="#4fb286" />
        <EditEntityPick v-model="form.trigger_npc_id" :items="npcs" :label="$t('story.trigger.person')" icon="mdi-account" color="#6f9fe8" />
        <v-text-field v-model="form.trigger_note" :label="$t('story.trigger.note')" :placeholder="$t('story.trigger.notePlaceholder')" variant="outlined" density="comfortable" hide-details class="edit-wide" />
      </EditFold>

      <template #footer>
        <v-btn v-if="beat" color="error" variant="text" prepend-icon="mdi-delete-outline" @click="remove">{{ $t('common.delete') }}</v-btn>
        <v-btn v-if="beat" variant="text" prepend-icon="mdi-archive-arrow-down-outline" @click="archive">{{ $t('story.archive.put') }}</v-btn>
        <v-spacer />
        <v-btn variant="text" @click="$emit('update:modelValue', false)">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :disabled="!form.title.trim()" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
      </template>
    </EditShell>
  </v-dialog>
</template>

<script setup lang="ts">
import { BEAT_KINDS, BEAT_KIND_COLORS, BEAT_KIND_ICONS, type BeatKind, type BeatStatus, type StoryBeat } from '~~/types/story'

/** Create or edit a beat: what happens, who/what is involved, where it sits. */
const props = defineProps<{ modelValue: boolean, beat: StoryBeat | null, defaultClusterId?: number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const { t } = useI18n()
const store = useStoryBoardStore()
const tone = useThemeTone()
const { dockAttrs, dockOutside, dockAccept } = useDockedDialog(720)

interface Form {
  title: string
  body: string
  kind: BeatKind
  status: BeatStatus
  cluster_id: number | null
  location_id: number | null
  entity_ids: number[]
  in_tray: boolean
  played_session_id: number | null
  trigger_location_id: number | null
  trigger_npc_id: number | null
  trigger_note: string
}
const empty = (): Form => ({ title: '', body: '', kind: 'scene', status: 'idea', cluster_id: props.defaultClusterId ?? null, location_id: null, entity_ids: [], in_tray: false, played_session_id: null, trigger_location_id: null, trigger_npc_id: null, trigger_note: '' })
const form = ref<Form>(empty())
const saving = ref(false)
const sessions = ref<{ id: number, session_number: number | null, title: string }[]>([])

/** A new beat starts with its cluster's entries plus its quest's involved ones. */
function clusterDefaults(clusterId: number | null): number[] {
  const c = clusterId ? store.clusters.find(x => x.id === clusterId) : null
  if (!c) return []
  const quest = c.quest_id ? store.quests.find(q => q.id === c.quest_id) : null
  return [...new Set([...(c.entities ?? []).map(e => e.id), ...(quest?.involved ?? []).map(e => e.id)])]
}

watch(() => props.modelValue, async (open) => {
  if (!open) return
  const b = props.beat
  form.value = b
    ? { title: b.title, body: b.body ?? '', kind: b.kind, status: b.status, cluster_id: b.cluster_id, location_id: b.location_id, entity_ids: b.entities.map(e => e.id), in_tray: b.tray_order !== null, played_session_id: b.played_session_id, trigger_location_id: b.trigger_location_id ?? null, trigger_npc_id: b.trigger_npc_id ?? null, trigger_note: b.trigger_note ?? '' }
    : { ...empty(), entity_ids: clusterDefaults(props.defaultClusterId ?? null) }
  if (store.campaignId) {
    sessions.value = await $fetch<typeof sessions.value>('/api/sessions', { query: { campaignId: store.campaignId } }).catch(() => [])
  }
}, { immediate: true })

// New beat moved to another cluster → swap that cluster's defaults, keep anything added by hand
watch(() => form.value.cluster_id, (now, before) => {
  if (props.beat || !props.modelValue) return
  const old = new Set(clusterDefaults(before ?? null))
  const kept = form.value.entity_ids.filter(id => !old.has(id))
  form.value.entity_ids = [...new Set([...kept, ...clusterDefaults(now)])]
})

const clusterOptions = computed(() => [
  { title: t('story.sparks.title'), value: null },
  ...store.clusters.map(c => ({ title: c.title, value: c.id })),
])
const sessionOptions = computed(() => sessions.value.map(s => ({ title: s.session_number ? `#${s.session_number} ${s.title}` : s.title, value: s.id })))
const kinds = computed(() => BEAT_KINDS.map(k => ({ value: k, label: t(`story.kind.${k}`), icon: BEAT_KIND_ICONS[k], color: BEAT_KIND_COLORS[k], hint: t(`story.kindHint.${k}`) })))
const { beats: beatLooks } = useStatusLooks()
const statuses = computed(() => beatLooks.value.map(o => ({ value: o.key as BeatStatus, label: o.label, icon: o.icon, color: o.color })))
const places = computed(() => store.entities.filter(e => e.type === 'Location'))
const triggerPeek = computed(() => [form.value.trigger_location_id, form.value.trigger_npc_id].map(id => store.entities.find(e => e.id === id)?.name).concat(form.value.trigger_note).filter(Boolean).join(', '))
const npcs = computed(() => store.entities.filter(e => e.type === 'NPC'))

async function save() {
  saving.value = true
  try {
    const data = { ...form.value, body: form.value.body || null }
    if (props.beat) await store.updateBeat(props.beat.id, data)
    else await store.addBeat(data)
    emit('update:modelValue', false)
  }
  finally {
    saving.value = false
  }
}

async function archive() {
  if (!props.beat) return
  await store.updateBeat(props.beat.id, { archived: true })
  emit('update:modelValue', false)
}

async function remove() {
  if (!props.beat) return
  await store.deleteBeat(props.beat.id)
  emit('update:modelValue', false)
}
</script>
