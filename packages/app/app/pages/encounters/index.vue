<template>
  <v-container fluid>
    <UiPageHeader v-if="!encounterStore.isEncounterOpen" :title="$t('encounters.title')" icon="mdi-sword-cross" color="#d9534f" :count="encounterStore.encounters.length" help="encounters">
      <template #actions>
        <ClientOnly><SharedPinboard /></ClientOnly>
        <v-btn
          color="primary"
          prepend-icon="mdi-plus"
          @click="showCreateDialog = true"
        >
          {{ $t('encounters.create') }}
        </v-btn>
      </template>
    </UiPageHeader>

    <!-- Inline Encounter Detail -->
    <EncountersEncounterDetail v-if="encounterStore.isEncounterOpen" class="mb-4" />

    <!-- Loading State -->
    <v-row v-if="!encounterStore.isEncounterOpen && encounterStore.loading">
      <v-col v-for="i in 3" :key="i" cols="12" md="6" lg="4">
        <v-skeleton-loader type="card" />
      </v-col>
    </v-row>

    <!-- Fights as pictures: what's next first, spares apart, the past in a closed pile -->
    <template v-if="!encounterStore.isEncounterOpen && !encounterStore.loading">
      <SharedListBar :list="list" no-view />
      <p v-if="list.active && !list.shown.length" class="py-4">{{ $t('listBar.none') }}</p>
      <section v-for="g in groups" :key="g.key" class="fights">
        <h2 v-if="g.key === 'spare'" class="fights__head"><v-icon size="22">mdi-shield-half-full</v-icon>{{ $t('encounters.spare') }}</h2>
        <div class="fights__grid" :class="{ 'fights__grid--small': g.key === 'spare' }">
          <EncountersEncounterTile v-for="e in g.list" :key="e.id" :encounter="e" :name="g.key === 'spare' ? spareName(e.name) : e.name" :small="g.key === 'spare'" @open="encounterStore.openEncounter(e.id)" @start="start(e)" @rename="startRename(e)" @delete="startDelete(e)" />
        </div>
      </section>
      <template v-if="finished.length">
        <StoryPile :label="$t('encounters.statuses.finished')" icon="mdi-flag-checkered" color="#8a94a0" accepts="scene" :count="finished.length" :images="pastImages" :open="pastOpen || list.active" @toggle="pastOpen = !pastOpen" />
        <div v-if="pastOpen || list.active" class="fights__grid fights__grid--small mt-3">
          <EncountersEncounterTile v-for="e in finished" :key="e.id" small :encounter="e" :name="e.name" @open="encounterStore.openEncounter(e.id)" @rename="startRename(e)" @delete="startDelete(e)" />
        </div>
      </template>
    </template>

    <!-- Empty State -->
    <ClientOnly v-if="!encounterStore.isEncounterOpen && !encounterStore.loading && encounterStore.encounters.length === 0 && encounterStore.loaded">
      <v-empty-state
        icon="mdi-sword-cross"
        :title="$t('encounters.empty')"
        :text="$t('encounters.emptyText')"
      >
        <template #actions>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('encounters.create') }}
          </v-btn>
        </template>
      </v-empty-state>
      <template #fallback>
        <v-container class="text-center py-16">
          <v-icon icon="mdi-sword-cross" size="64" color="grey" class="mb-4" />
          <h2 class="text-headline-medium mb-2">{{ $t('encounters.empty') }}</h2>
          <p class="text-body-large text-medium-emphasis mb-4">{{ $t('encounters.emptyText') }}</p>
          <v-btn color="primary" prepend-icon="mdi-plus" @click="showCreateDialog = true">
            {{ $t('encounters.create') }}
          </v-btn>
        </v-container>
      </template>
    </ClientOnly>

    <!-- Create Dialog -->
    <ClientOnly>
      <v-dialog v-model="showCreateDialog" max-width="500" persistent>
        <v-card>
          <v-card-title>{{ $t('encounters.create') }}</v-card-title>
          <v-card-text>
            <v-text-field
              v-model="newEncounterName"
              :label="$t('encounters.name')"
              autofocus
              @keyup.enter="createEncounter"
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn @click="showCreateDialog = false">{{ $t('common.cancel') }}</v-btn>
            <v-btn color="primary" :loading="creating" :disabled="!newEncounterName.trim()" @click="createEncounter">
              {{ $t('common.create') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
    </ClientOnly>

    <ClientOnly>
      <v-dialog v-model="renameOpen" max-width="500">
        <v-card>
          <v-card-title>{{ $t('encounters.rename') }}</v-card-title>
          <v-card-text><v-text-field v-model="renameTo" :label="$t('encounters.name')" autofocus hide-details @keyup.enter="saveName" /></v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn @click="renameOpen = false">{{ $t('common.cancel') }}</v-btn>
            <v-btn color="primary" :disabled="!renameTo.trim()" @click="saveName">{{ $t('common.save') }}</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>
    </ClientOnly>

    <!-- Delete Confirmation -->
    <ClientOnly>
      <UiDeleteConfirmDialog
        v-model="showDeleteDialog"
        :title="$t('encounters.deleteTitle')"
        :message="$t('encounters.deleteConfirm', { name: deletingEncounter?.name })"
        :loading="deleting"
        @confirm="confirmDelete"
        @cancel="showDeleteDialog = false"
      />
    </ClientOnly>
  </v-container>
</template>

<script setup lang="ts">
import type { Encounter } from '~~/types/encounter'

const { t } = useI18n()
const campaignStore = useCampaignStore()
const encounterStore = useEncounterStore()
const snackbarStore = useSnackbarStore()

const activeCampaignId = computed(() => campaignStore.activeCampaignId)

// Fetch encounters via store
if (import.meta.client) {
  watch(activeCampaignId, (id) => {
    if (id) encounterStore.fetchEncounters(id, true)
  }, { immediate: true })
}

// Create
const showCreateDialog = ref(false)
const newEncounterName = ref('')
const creating = ref(false)

async function createEncounter() {
  if (!newEncounterName.value.trim() || !activeCampaignId.value) return

  creating.value = true
  try {
    const encounter = await encounterStore.createEncounter(activeCampaignId.value, newEncounterName.value.trim())
    if (encounter) {
      showCreateDialog.value = false
      newEncounterName.value = ''
    }
    else {
      snackbarStore.error(t('common.error'))
    }
  }
  finally {
    creating.value = false
  }
}

// Delete
const showDeleteDialog = ref(false)
const deletingEncounter = ref<Encounter | null>(null)
const deleting = ref(false)

function startDelete(encounter: Encounter) {
  deletingEncounter.value = encounter
  showDeleteDialog.value = true
}

async function confirmDelete() {
  if (!deletingEncounter.value) return

  deleting.value = true
  try {
    const success = await encounterStore.deleteEncounter(deletingEncounter.value.id)
    if (success) {
      showDeleteDialog.value = false
      deletingEncounter.value = null
    }
    else {
      snackbarStore.error(t('common.error'))
    }
  }
  finally {
    deleting.value = false
  }
}

// The running fight, then the ones ready to go. Names that start with "Backup" are spares.
const isSpare = (e: Encounter) => /^(backup|reserve)\b/i.test(e.name)
const spareName = (name: string) => name.replace(/^(backup|reserve)\s*[:\-–]?\s*/i, '') || name
const ORDER: Record<Encounter['status'], number> = { active: 0, initiative: 1, setup: 2, finished: 3 }
const DANGER = { easy: '#5fae6b', low: '#a3b84c', moderate: '#dba53a', high: '#e0733c', brutal: '#d9434f' }
const list = useGrowingList({
  key: 'encounters',
  own: true,
  items: () => encounterStore.encounters,
  name: e => e.name,
  words: e => (e.faces ?? []).map(f => f.name).join(' '),
  kinds: e => (e.danger ? [{ key: e.danger, label: t(`encounters.danger.${e.danger}`), icon: 'mdi-skull', color: DANGER[e.danger] }] : []),
  made: e => e.created_at,
})
const groups = computed(() => {
  const open = list.shown.filter(e => e.status !== 'finished').sort((a, b) => ORDER[a.status] - ORDER[b.status])
  return [
    { key: 'next', list: open.filter(e => !isSpare(e) || e.status !== 'setup') },
    { key: 'spare', list: open.filter(e => isSpare(e) && e.status === 'setup') },
  ].filter(g => g.list.length)
})
const finished = computed(() => list.shown.filter(e => e.status === 'finished'))
const pastOpen = ref(false)
const pastImages = computed(() => finished.value.map(e => e.faces?.find(f => !f.player && f.image)?.image).filter((i): i is string => !!i))

/** One click from the picture to rolling initiative; a fight that's going just opens */
async function start(e: Encounter) {
  await encounterStore.openEncounter(e.id)
  if (e.status === 'setup' && encounterStore.isEncounterOpen) await encounterStore.updateEncounterStatus('initiative')
}

const renameOpen = ref(false)
const renameTo = ref('')
const renaming = ref<Encounter | null>(null)
function startRename(e: Encounter) {
  renaming.value = e
  renameTo.value = e.name
  renameOpen.value = true
}
async function saveName() {
  const name = renameTo.value.trim()
  if (!name || !renaming.value || !activeCampaignId.value) return
  try {
    await $fetch(`/api/encounters/${renaming.value.id}` as string, { method: 'PATCH', body: { name } })
    renameOpen.value = false
    await encounterStore.fetchEncounters(activeCampaignId.value, true)
  }
  catch {
    snackbarStore.error(t('common.error'))
  }
}
</script>

<style scoped>
.fights {
  margin-bottom: 22px;
}
.fights__head {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
  font-size: 18px;
  font-weight: 700;
}
.fights__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
  gap: 14px;
  align-items: start;
}
.fights__grid--small {
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr));
}
</style>
