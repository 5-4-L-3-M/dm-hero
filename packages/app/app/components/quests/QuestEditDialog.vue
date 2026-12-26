<template>
  <v-dialog :model-value="show" v-bind="dockAttrs" @click:outside="dockOutside" @update:model-value="v => dockAccept(v) && $emit('update:show', v)">
    <EditShell v-model:name="form.name" :name-placeholder="$t('quests.new')" icon="mdi-script-text" :icon-color="tone(kindColor('quest'))" @close="$emit('update:show', false)">
      <v-progress-linear v-if="loading" indeterminate class="mb-3" />
      <EditPick v-model="form.status" :options="statuses" :label="$t('quests.status')" />
      <SharedTextArea v-model="form.description" :label="$t('quests.description')" variant="outlined" rows="4" auto-grow hide-details class="mt-3" />

      <EditSection icon="mdi-checkbox-marked-outline" color="#6fbf73" :title="$t('quests.objectives')">
        <div class="edit-wide">
          <div v-for="(o, i) in form.objectives" :key="i" class="d-flex align-start ga-1">
            <QuestsObjective :objective="o" class="flex-grow-1" @change="Object.assign(o, $event)">
              <v-text-field v-model="o.text" variant="underlined" density="compact" hide-details />
            </QuestsObjective>
            <v-btn icon="mdi-close" variant="text" size="small" :aria-label="$t('common.delete')" @click="form.objectives.splice(i, 1)" />
          </div>
          <v-text-field v-model="newObjective" :placeholder="$t('quests.addObjective')" prepend-inner-icon="mdi-plus" variant="plain" density="compact" hide-details @keyup.enter="addObjective" />
        </div>
      </EditSection>

      <EditSection icon="mdi-account-voice" color="#d99a5b" :title="$t('quests.givers')">
        <template #side>
          <v-switch v-model="form.giver_hidden" :label="$t('quests.giverHidden')" color="primary" density="compact" hide-details class="flex-grow-0">
            <v-tooltip activator="parent" location="top" max-width="260">{{ $t('quests.giverHiddenHint') }}</v-tooltip>
          </v-switch>
        </template>
        <EditFaces v-model="form.giver_ids" :items="givers" :label="$t('quests.givers')" />
      </EditSection>
      <EditSection icon="mdi-account-multiple" color="#6f9fe8" :title="$t('quests.involved')">
        <EditFaces v-model="form.involved_ids" :items="involvable" :label="$t('quests.involved')" />
      </EditSection>

      <EditSection icon="mdi-star-outline" color="#d6b13f" :title="$t('edit.howBig')" class="edit-rest">
        <EditPick v-model="form.importance" :options="sizes" :label="$t('edit.howBig')" />
        <v-switch v-model="form.optional" :label="$t('quests.optional')" color="primary" density="comfortable" hide-details class="ml-1" />
        <EditEntityPick v-model="form.location_id" :items="places" :label="$t('quests.location')" icon="mdi-map-marker" color="#4fb286" create-type="Location" />
        <v-text-field v-model="form.reward" :label="$t('quests.reward')" prepend-inner-icon="mdi-treasure-chest" variant="outlined" density="comfortable" hide-details />
      </EditSection>
      <EditSection :title="$t('story.storyline.label')">
        <EditLinePick v-model="form.storyline_id" />
      </EditSection>

      <template #footer>
        <v-btn v-if="questId" color="error" variant="text" prepend-icon="mdi-delete-outline" @click="remove">{{ $t('common.delete') }}</v-btn>
        <v-btn v-if="questId" variant="text" prepend-icon="mdi-archive-arrow-down-outline" @click="archive">{{ $t('story.archive.put') }}</v-btn>
        <v-spacer />
        <v-btn variant="text" @click="$emit('update:show', false)">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :disabled="!form.name.trim()" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
      </template>
    </EditShell>
  </v-dialog>
</template>

<script setup lang="ts">
import { kindColor } from '~/utils/entityColors'
import type { Quest, QuestImportance, QuestObjective, QuestStatus } from '~~/types/story'

/** Create or edit a quest: status, who gave it, where, who's involved, reward and objectives. */
const props = defineProps<{ show: boolean, questId?: number | null, initialStatus?: QuestStatus }>()
const emit = defineEmits<{ 'update:show': [value: boolean], 'saved': [quest: Quest], 'deleted': [id: number] }>()

const store = useStoryBoardStore()
const { dockAttrs, dockOutside, dockAccept } = useDockedDialog(720)
const campaignStore = useCampaignStore()
const tone = useThemeTone()
const { t } = useI18n()

interface Form {
  name: string
  description: string
  status: QuestStatus
  giver_ids: number[]
  giver_hidden: boolean
  importance: QuestImportance
  optional: boolean
  location_id: number | null
  storyline_id: number | null
  reward: string
  objectives: QuestObjective[]
  involved_ids: number[]
}
const blank = (): Form => ({
  name: '', description: '', status: props.initialStatus ?? 'rumor', giver_ids: [], giver_hidden: false, importance: 'minor', optional: false,
  location_id: null, storyline_id: null, reward: '', objectives: [], involved_ids: [],
})
const form = ref<Form>(blank())
const loading = ref(false)
const saving = ref(false)
const newObjective = ref('')

const givers = computed(() => store.entities.filter(e => ['NPC', 'Faction', 'Player'].includes(e.type)))
const involvable = computed(() => store.entities.filter(e => e.id !== props.questId))
const places = computed(() => store.entities.filter(e => e.type === 'Location'))
const { quests: questLooks } = useStatusLooks()
const statuses = computed(() => questLooks.value.map(o => ({ value: o.key as QuestStatus, label: o.label, icon: o.icon, color: o.color })))
const sizes = computed(() => [
  { value: 'major' as QuestImportance, label: t('quests.major'), icon: 'mdi-star', color: '#d6b13f' },
  { value: 'minor' as QuestImportance, label: t('quests.minor'), icon: 'mdi-star-outline', color: '#8a94a0' },
])

watch(() => props.show, async (open) => {
  if (!open) return
  form.value = blank()
  newObjective.value = ''
  loading.value = true
  try {
    await store.load(campaignStore.activeCampaignIdNumber)
    if (props.questId) {
      const q = await $fetch<Quest>(`/api/quests/${props.questId}`)
      form.value = { name: q.name, description: q.description ?? '', status: q.status, giver_ids: [...q.giver_ids], giver_hidden: q.giver_hidden, importance: q.importance ?? 'major', optional: !!q.optional, location_id: q.location_id, storyline_id: q.storyline_id, reward: q.reward ?? '', objectives: q.objectives.map(o => ({ ...o })), involved_ids: (q.involved ?? []).map(e => e.id) }
    }
  }
  finally {
    loading.value = false
  }
}, { immediate: true })

function addObjective() {
  const text = newObjective.value.trim()
  if (!text) return
  form.value.objectives.push({ text, done: false })
  newObjective.value = ''
}

async function save() {
  addObjective()
  saving.value = true
  try {
    const data: Partial<Quest> = { ...form.value, description: form.value.description || null, reward: form.value.reward || null }
    const quest = await store.saveQuest(props.questId ?? null, data)
    emit('saved', quest)
    emit('update:show', false)
  }
  finally {
    saving.value = false
  }
}

async function archive() {
  if (!props.questId) return
  await store.setQuestArchived(props.questId, true)
  emit('deleted', props.questId)
  emit('update:show', false)
}

async function remove() {
  if (!props.questId) return
  await store.deleteQuest(props.questId)
  emit('deleted', props.questId)
  emit('update:show', false)
}
</script>
