<template>
  <v-container>
    <UiPageHeader :title="$t('encounters.title')" icon="mdi-sword-cross" color="#d9534f" :count="encounterStore.encounters.length">
      <template #actions>
        <v-btn
          v-show="!encounterStore.isEncounterOpen"
          color="primary"
          prepend-icon="mdi-plus"
          @click="showCreateDialog = true"
        >
          {{ $t('encounters.create') }}
        </v-btn>
      </template>
    </UiPageHeader>

    <!-- Global Campaign Pinboard -->
    <div class="sticky-pinboard mb-4">
      <SharedPinboard ref="pinboardRef" />
    </div>

    <!-- Inline Encounter Detail -->
    <EncountersEncounterDetail v-if="encounterStore.isEncounterOpen" class="mb-4" />

    <!-- Loading State -->
    <v-row v-if="!encounterStore.isEncounterOpen && encounterStore.loading">
      <v-col v-for="i in 3" :key="i" cols="12" md="6" lg="4">
        <v-skeleton-loader type="card" />
      </v-col>
    </v-row>

    <!-- Encounter Cards -->
    <SharedCardGrid v-if="!encounterStore.isEncounterOpen && !encounterStore.loading && encounterStore.encounters.length > 0">
      <SharedListCard
        v-for="encounter in encounterStore.encounters"
        :key="encounter.id"
        :name="encounter.name"
        icon="mdi-sword-cross"
        :color="STATUS_LOOKS[encounter.status].color"
        :facts="formatDate(encounter.created_at)"
        :faded="encounter.status === 'finished'"
        @open="encounterStore.openEncounter(encounter.id)"
      >
        <template #pills>
          <SharedFact :icon="STATUS_LOOKS[encounter.status].icon" :color="STATUS_LOOKS[encounter.status].color">
            {{ $t(`encounters.statuses.${encounter.status}`) }}<template v-if="encounter.status === 'active'"> · {{ $t('encounters.round') }} {{ encounter.round }}</template>
          </SharedFact>
          <SharedFact v-if="encounter._participantCount" icon="mdi-account-group" :label="$t('encounters.participants')">{{ encounter._participantCount }}</SharedFact>
        </template>
        <template #tools>
          <v-btn icon="mdi-delete" size="x-small" variant="text" :title="$t('common.delete')" :aria-label="$t('common.delete')" @click="startDelete(encounter)" />
        </template>
      </SharedListCard>
    </SharedCardGrid>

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

// Helpers
const STATUS_LOOKS: Record<Encounter['status'], { icon: string, color: string }> = {
  setup: { icon: 'mdi-pencil-ruler', color: '#4f8fe0' },
  initiative: { icon: 'mdi-lightning-bolt', color: '#d19a2a' },
  active: { icon: 'mdi-sword-cross', color: '#d9534f' },
  finished: { icon: 'mdi-flag-checkered', color: '#8a94a0' },
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString()
}
</script>

<style scoped>
</style>
