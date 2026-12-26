<template>
  <v-dialog :model-value="modelValue" v-bind="dockAttrs" @click:outside="dockOutside" @update:model-value="v => dockAccept(v) && $emit('update:modelValue', v)">
    <EditShell v-model:name="form.title" :name-placeholder="$t('story.cluster.new')" :banner="banner" :banner-focus="live?.image_focus ? look?.focus : undefined" @close="$emit('update:modelValue', false)">
      <template v-if="cluster" #tools>
        <v-btn rounded="pill" size="small" variant="tonal" prepend-icon="mdi-camera" @click="pictureOpen = true">{{ $t('edit.picture') }}</v-btn>
      </template>

      <EditPick v-model="form.side" :options="sides" :label="$t('edit.mainOrSide')" />

      <EditSection :title="$t('story.storyline.label')">
        <EditLinePick v-model="form.storyline_id" />
      </EditSection>

      <div class="pair">
        <EditSection :title="$t('edit.howHot')">
          <template #side>
            <button type="button" role="switch" class="bare keep" :class="{ 'keep--on': form.heat_pinned }" :aria-checked="form.heat_pinned" @click="form.heat_pinned = !form.heat_pinned">
              <v-icon size="16">{{ form.heat_pinned ? 'mdi-pin' : 'mdi-pin-outline' }}</v-icon>{{ $t('edit.keepHeat') }}
              <v-tooltip activator="parent" location="top" max-width="260">{{ $t('edit.keepHeatHint') }}</v-tooltip>
            </button>
          </template>
          <EditPick v-model="form.heat" :options="heats" :label="$t('edit.howHot')" class="edit-wide" />
        </EditSection>
        <EditSection :title="$t('story.cluster.status')">
          <EditPick v-model="stage" :options="stages" :label="$t('story.cluster.status')" class="edit-wide" />
        </EditSection>
      </div>

      <EditSection :title="$t('edit.placeAndQuest')">
        <EditEntityPick v-model="form.location_id" :items="places" :label="$t('story.cluster.location')" icon="mdi-map-marker" color="#4fb286" create-type="Location" />
        <EditEntityPick v-model="form.quest_id" :items="store.quests" :label="$t('story.cluster.quest')" icon="mdi-script-text" color="#d6b13f" />
      </EditSection>

      <EditSection :title="$t('edit.whosIn')">
        <EditFaces v-model="form.entity_ids" :items="store.entities" :label="$t('story.cluster.involved')" />
      </EditSection>

      <EditSection :title="$t('story.clock.title')">
        <EditPick v-model="form.clock_size" :options="clocks" :label="$t('story.clock.title')">
          <template #icon="{ option }">
            <v-icon v-if="!option.value" size="26">mdi-circle-off-outline</v-icon>
            <StoryClockDial v-else :size="option.value" :filled="0" :diameter="30" readonly />
          </template>
        </EditPick>
        <v-text-field v-if="form.clock_size" v-model="form.clock_label" :label="$t('story.clock.label')" :placeholder="$t('story.clock.labelPlaceholder')" variant="outlined" density="comfortable" hide-details />
      </EditSection>

      <EditSection :title="$t('story.cluster.notes')">
        <SharedTextArea v-model="form.notes" :aria-label="$t('story.cluster.notes')" variant="outlined" rows="2" auto-grow hide-details class="edit-wide" />
      </EditSection>

      <template #footer>
        <v-spacer />
        <v-btn variant="text" @click="$emit('update:modelValue', false)">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :disabled="!form.title.trim()" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
      </template>
    </EditShell>
  </v-dialog>
  <StoryPicture v-if="cluster" v-model="pictureOpen" :cluster="live" />
</template>

<script setup lang="ts">
import { CLUSTER_HEATS, STORY_STAGES, type ClusterHeat, type ClusterStatus, type StoryCluster, type StoryStage } from '~~/types/story'

/** Create or edit a story: main or side, its storyline (= color), how hot, where it sits, place, quest and people. */
const props = defineProps<{ modelValue: boolean, cluster: StoryCluster | null, /** A new one starts on this storyline */ lineId?: number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean], 'created': [cluster: StoryCluster] }>()

const store = useStoryBoardStore()
const { t } = useI18n()
const { tileOf } = useStoryTiles()
const { dockAttrs, dockOutside, dockAccept } = useDockedDialog(780)

interface Form { title: string, side: boolean, storyline_id: number | null, heat: ClusterHeat, status: ClusterStatus, location_id: number | null, quest_id: number | null, notes: string, entity_ids: number[], heat_pinned: boolean, clock_size: number | null, clock_label: string }
const blank = (): Form => ({ title: '', side: false, storyline_id: props.lineId ?? store.storylines[0]?.id ?? null, heat: 'warm', status: 'active', location_id: null, quest_id: null, notes: '', entity_ids: [], heat_pinned: false, clock_size: null, clock_label: '' })
const form = ref<Form>(blank())
const saving = ref(false)
const pictureOpen = ref(false)
/** Only set once picked here, so a story that sorts itself keeps doing so */
const picked = ref<StoryStage | null>(null)

watch(() => props.modelValue, (open) => {
  if (!open) return
  const c = props.cluster
  picked.value = null
  form.value = c
    ? { title: c.title, side: !!c.side, storyline_id: c.storyline_id, heat: c.heat, status: c.status, location_id: c.location_id, quest_id: c.quest_id, notes: c.notes ?? '', entity_ids: (c.entities ?? []).map(e => e.id), heat_pinned: !!c.heat_pinned, clock_size: c.clock_size ?? null, clock_label: c.clock_label ?? '' }
    : blank()
}, { immediate: true })

/** The story as it is now (its picture can change while this is open) */
const live = computed(() => store.clusters.find(c => c.id === props.cluster?.id) ?? null)
const look = computed(() => (live.value ? tileOf(live.value) : undefined))
const places = computed(() => store.entities.filter(e => e.type === 'Location'))
const banner = computed(() => look.value?.image ?? places.value.find(p => p.id === form.value.location_id)?.image_url ?? null)

const sides = computed(() => [
  { value: false, label: t('edit.main'), icon: 'mdi-crown', color: '#d99a5b' },
  { value: true, label: t('edit.side'), icon: 'mdi-compass-outline', color: '#7f9bd1' },
])
const heats = computed(() => CLUSTER_HEATS.map(h => ({ value: h, label: t(`story.heat.${h}`), ...{ cold: { icon: 'mdi-snowflake', color: '#5fa8e8' }, warm: { icon: 'mdi-white-balance-sunny', color: '#e0a23c' }, hot: { icon: 'mdi-fire', color: '#e0605e' } }[h] })))

const STAGE_STATUS: Record<StoryStage, ClusterStatus> = { wall: 'active', simmer: 'dormant', done: 'resolved' }
const stages = computed(() => STORY_STAGES.map(s => ({ value: s, label: t(`story.clusterStatus.${STAGE_STATUS[s]}`), ...{ wall: { icon: 'mdi-play-circle-outline', color: '#6fbf5b' }, simmer: { icon: 'mdi-pot-steam-outline', color: '#e0a23c' }, done: { icon: 'mdi-check-circle-outline', color: '#5fa8e8' } }[s] })))
const stage = computed<StoryStage>({
  get: () => picked.value ?? look.value?.stage ?? 'wall',
  set: (s) => {
    picked.value = s
    form.value.status = STAGE_STATUS[s]
  },
})

const clocks = computed(() => [{ value: null as number | null, label: t('story.clock.none'), bare: true }, ...[4, 6, 8].map(n => ({ value: n as number | null, label: String(n), hint: t('story.clock.segments', { n }) }))])

async function save() {
  saving.value = true
  try {
    const data = { ...form.value, notes: form.value.notes || null, ...(picked.value ? { stage: picked.value } : {}) }
    if (props.cluster) await store.updateCluster(props.cluster.id, data)
    else emit('created', await store.addCluster({ stage: 'wall', ...data }))
    emit('update:modelValue', false)
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 0 20px;
}
.pair > .part {
  margin-top: 20px;
}
.pair :deep(.part__head) {
  min-height: 26px;
}
.keep {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  opacity: 0.7;
}
.keep--on.keep--on {
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  opacity: 1;
}
.keep:hover {
  opacity: 1;
}
</style>
