<template>
  <div v-if="encounter">
    <!-- Header, row 1: name and state -->
    <div class="d-flex align-center ga-2 mb-2 flex-wrap">
      <v-btn icon="mdi-arrow-left" variant="text" @click="isDemo ? encounterStore.endDemo() : encounterStore.closeEncounter()" />
      <span class="text-headline-small enc-title">{{ encounter.name }}</span>
      <v-chip size="small" :color="statusColor(encounter.status)" variant="tonal">
        {{ $t(`encounters.statuses.${encounter.status}`) }}
      </v-chip>
      <v-chip v-if="isDemo" size="small" color="warning" variant="flat" prepend-icon="mdi-flask-outline">{{ $t('encounters.guided.testRun') }}</v-chip>
      <v-btn v-if="isDemo" size="small" color="warning" variant="tonal" @click="encounterStore.endDemo()">{{ $t('encounters.guided.endTestRun') }}</v-btn>
      <v-btn v-else-if="encounter.status === 'setup' || encounter.status === 'initiative'" size="small" variant="tonal" prepend-icon="mdi-flask-outline" @click="encounterStore.startDemo()">{{ $t('encounters.guided.testRun') }}</v-btn>
    </div>

    <!-- Row 2: turn controls on the left, tools on the right -->
    <div class="d-flex align-center ga-2 mb-4 flex-wrap">
      <template v-if="isCombat">
        <v-btn icon="mdi-chevron-left" size="small" variant="tonal" @click="encounterStore.prevTurn()" />
        <v-chip color="primary" variant="flat" prepend-icon="mdi-refresh" class="font-weight-bold flex-shrink-0">
          {{ $t('encounters.round') }} {{ encounter.round }}
        </v-chip>
        <v-chip v-if="encounterStore.currentTurnParticipant" variant="tonal" prepend-icon="mdi-account-arrow-right" class="flex-shrink-0">
          {{ turnName }}
        </v-chip>
        <v-btn icon="mdi-chevron-right" size="small" variant="tonal" @click="onAdvanceTurn" />
      </template>
      <v-spacer />
      <v-btn
        v-if="encounter.status !== 'finished'"
        size="small"
        :variant="encounter.guided ? 'flat' : 'tonal'"
        :color="encounter.guided ? 'primary' : undefined"
        :prepend-icon="encounter.guided ? 'mdi-map-marker-path' : 'mdi-map-marker-off-outline'"
        @click="encounterStore.setGuided(!encounter.guided)"
      >
        {{ encounter.guided ? $t('encounters.guided.toggleOn') : $t('encounters.guided.toggleOff') }}
      </v-btn>
      <v-btn size="small" :variant="showNotepad ? 'flat' : 'tonal'" prepend-icon="mdi-note-edit-outline" @click="showNotepad = !showNotepad">
        {{ $t('encounters.combat.notepad') }}
      </v-btn>
      <v-menu>
        <template #activator="{ props: mp }">
          <v-btn v-bind="mp" size="small" variant="tonal" prepend-icon="mdi-monitor-share" append-icon="mdi-menu-down">
            {{ $t('encounters.combat.display') }}
          </v-btn>
        </template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-account-group" :title="$t('encounters.combat.displayInitiative')" :subtitle="$t('encounters.combat.displayHint')" @click="copyDisplayLink('initiative')" />
          <v-list-item prepend-icon="mdi-script-text-outline" :title="$t('encounters.combat.displayLog')" :subtitle="$t('encounters.combat.displayLogHint')" @click="copyDisplayLink('log')" />
        </v-list>
      </v-menu>
      <v-btn
        v-if="encounter.status !== 'finished'"
        size="small"
        :variant="showNaval ? 'flat' : 'tonal'"
        prepend-icon="mdi-ferry"
        @click="showNaval = !showNaval"
      >
        {{ $t('naval.button') }}
      </v-btn>
    </div>

    <!-- Ships (naval combat): shown when the encounter has ships or the DM opens it -->
    <EncountersEncounterNavalPanel
      v-if="encounter.status !== 'finished'"
      :encounter-id="encounter.id"
      :round="encounter.round"
      :open="showNaval"
    />

    <!-- SETUP PHASE: participant list + add -->
    <template v-if="encounter.status === 'setup'">
      <EncountersEncounterSetupList
        :participants="encounterStore.participants"
        @remove="onRemove"
        @update-participant="onUpdate"
      />
      <div class="d-flex ga-2 mt-4">
        <v-btn color="primary" prepend-icon="mdi-plus" @click="showAdd = true">
          {{ $t('encounters.addParticipants') }}
        </v-btn>
        <v-spacer />
        <v-btn
          color="info"
          prepend-icon="mdi-lightning-bolt"
          :disabled="encounterStore.participants.length === 0"
          @click="toInitiative"
        >
          {{ $t('encounters.rollInitiative') }}
        </v-btn>
      </div>
    </template>

    <!-- INITIATIVE PHASE: enter initiative values -->
    <template v-else-if="encounter.status === 'initiative'">
      <EncountersEncounterSetupList
        :participants="encounterStore.participants"
        show-initiative
        @remove="onRemove"
        @update-participant="onUpdate"
      />
      <div class="d-flex ga-2 mt-4">
        <v-btn color="primary" prepend-icon="mdi-plus" @click="showAdd = true">
          {{ $t('encounters.addParticipants') }}
        </v-btn>
        <v-spacer />
        <span v-if="!allIniSet" class="text-body-small text-medium-emphasis align-self-center mr-2">{{ $t('encounters.combat.missingInitiative') }}</span>
        <v-btn
          color="success"
          prepend-icon="mdi-sword-cross"
          :disabled="encounterStore.participants.length === 0"
          @click="startCombat"
        >
          {{ $t('encounters.startCombat') }}
        </v-btn>
      </div>
    </template>

    <!-- ACTIVE: the cool combat view -->
    <template v-else-if="encounter.status === 'active'">
      <EncountersEncounterDiceRoller class="mb-3" />
      <EncountersEncounterCombatView
        :participants="encounterStore.participants"
        :current-turn-index="encounter.current_turn_index"
        :encounter-id="encounter.id"
        :guided="!!encounter.guided"
        @update-participant="onUpdate"
        @select-participant="onSelectTile"
        @remove-participant="onRemove"
        @end-turn="onAdvanceTurn"
      />
      <EncountersEncounterLog :entries="encounter.combat_log ?? []" class="mt-3" />
      <div class="d-flex ga-2 mt-4">
        <v-btn color="primary" prepend-icon="mdi-plus" variant="tonal" @click="showAdd = true">
          {{ $t('encounters.addParticipants') }}
        </v-btn>
        <v-spacer />
        <v-btn color="error" prepend-icon="mdi-stop" @click="showEndDialog = true">
          {{ $t('encounters.endCombat') }}
        </v-btn>
      </div>
    </template>

    <!-- FINISHED: read-only summary -->
    <template v-else-if="encounter.status === 'finished'">
      <EncountersEncounterCombatView
        :participants="encounterStore.participants"
        :current-turn-index="-1"
        :encounter-id="encounter.id"
        :interactive="false"
        @update-participant="onUpdate"
      />
      <div class="d-flex justify-end mt-4">
        <v-btn color="primary" prepend-icon="mdi-restart" @click="resetEncounter">
          {{ $t('encounters.restart') }}
        </v-btn>
      </div>
    </template>

    <ClientOnly>
      <EncountersEncounterAddParticipantDialog
        v-model="showAdd"
        :encounter-id="encounter.id"
        :existing-participants="encounterStore.participants"
        :require-initiative="isCombat || encounter.status === 'initiative'"
      />
    </ClientOnly>

    <!-- Sticky notepad for the fight -->
    <ClientOnly>
      <v-card v-if="showNotepad" class="combat-notepad" elevation="12">
        <div class="d-flex align-center px-3 py-1">
          <v-icon size="18" class="mr-2">mdi-note-edit-outline</v-icon>
          <span class="text-body-medium font-weight-medium">{{ $t('encounters.combat.notepad') }}</span>
          <v-spacer />
          <span v-if="notepadSaving" class="text-body-small text-medium-emphasis mr-2">{{ $t('encounters.combat.saving') }}</span>
          <v-btn icon="mdi-close" size="x-small" variant="text" @click="showNotepad = false" />
        </div>
        <SharedEntityMarkdownEditor v-model="notepadText" height="300px" />
      </v-card>
    </ClientOnly>

    <!-- Expired effects dialog -->
    <v-dialog v-model="showExpiredDialog" max-width="400" persistent>
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon color="warning" class="mr-2">mdi-timer-off</v-icon>
          {{ $t('encounters.effectsExpired') }}
        </v-card-title>
        <v-card-text>
          <v-list density="compact">
            <v-list-item v-for="name in expiredEffectNames" :key="name">
              <template #prepend>
                <v-icon color="warning" size="small">mdi-close-circle</v-icon>
              </template>
              <v-list-item-title>{{ name }}</v-list-item-title>
            </v-list-item>
          </v-list>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="primary" variant="flat" @click="showExpiredDialog = false">
            {{ $t('common.ok') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- End combat confirmation -->
    <v-dialog v-model="showEndDialog" max-width="400">
      <v-card>
        <v-card-title class="d-flex align-center">
          <v-icon color="error" class="mr-2">mdi-alert</v-icon>
          {{ $t('encounters.endCombat') }}
        </v-card-title>
        <v-card-text>{{ $t('encounters.endCombatConfirm') }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="showEndDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" variant="flat" @click="endCombat">{{ $t('encounters.endCombat') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { EncounterParticipant } from '~~/types/encounter'
import { takesTurn } from '~/stores/encounter'

const { t } = useI18n()
const encounterStore = useEncounterStore()
const snackbarStore = useSnackbarStore()

const showAdd = ref(false)
const showNaval = ref(false)
const showNotepad = ref(false)
const notepadText = ref('')
const notepadSaving = ref(false)
let notepadTimer: ReturnType<typeof setTimeout> | null = null
const showEndDialog = ref(false)
const showExpiredDialog = ref(false)
const expiredEffectNames = ref<string[]>([])
const encounter = computed(() => encounterStore.activeEncounter)
const isCombat = computed(() => encounter.value?.status === 'active')
const allIniSet = computed(() =>
  encounterStore.participants.length > 0
  && encounterStore.participants.every(p => p.initiative != null || p.in_reserve || (p.kind && p.kind !== 'normal')),
)
const isDemo = computed(() => !!(encounter.value as { demoOf?: number } | null)?.demoOf)
const turnName = computed(() => {
  const p = encounterStore.currentTurnParticipant
  if (!p) return ''
  return p.duplicate_index > 0 ? `${p.display_name} #${p.duplicate_index + 1}` : p.display_name
})

// Notepad: load with the encounter, save a moment after typing stops
watch(() => encounter.value?.id, () => {
  notepadText.value = encounter.value?.notepad ?? ''
}, { immediate: true })
watch(notepadText, (v) => {
  if (v === (encounter.value?.notepad ?? '')) return
  if (notepadTimer) clearTimeout(notepadTimer)
  notepadSaving.value = true
  notepadTimer = setTimeout(async () => {
    await encounterStore.saveNotepad(v)
    notepadSaving.value = false
  }, 600)
})

// The OBS display page: same server, read-only, no DM info
async function copyDisplayLink(which: 'initiative' | 'log' = 'initiative') {
  const url = `${window.location.origin}/display/${which}?campaign=${encounter.value?.campaign_id ?? ''}`
  try {
    await navigator.clipboard.writeText(url)
    snackbarStore.success(t('encounters.combat.displayCopied', { url }))
  }
  catch {
    snackbarStore.info(url, { timeout: 15000 })
  }
}

async function onRemove(id: number) {
  if (!encounter.value) return
  const ok = await encounterStore.removeParticipant(encounter.value.id, id)
  if (ok) snackbarStore.success(t('encounters.participantRemoved'))
}

async function onUpdate(id: number, updates: Partial<EncounterParticipant>) {
  if (!encounter.value) return
  await encounterStore.updateParticipant(encounter.value.id, id, updates)
}

async function toInitiative() {
  await encounterStore.updateEncounterStatus('initiative')
}

async function startCombat() {
  if (!encounter.value) return
  // The World Turn goes in automatically and stays at the bottom
  if (!encounterStore.participants.some(p => p.kind === 'world')) {
    await encounterStore.addSpecialTurn(encounter.value.id, 'world')
  }
  await encounterStore.sortByInitiative()
  const first = Math.max(0, encounterStore.participants.findIndex(takesTurn))
  const ok = await encounterStore.updateEncounterStatus('active', { round: 1, current_turn_index: first })
  if (ok) snackbarStore.success(t('encounters.combatStarted'))
}

async function onAdvanceTurn() {
  const { expiredEffects } = await encounterStore.advanceTurn()
  if (expiredEffects.length > 0) {
    expiredEffectNames.value = expiredEffects
    showExpiredDialog.value = true
  }
}

async function endCombat() {
  showEndDialog.value = false
  const ok = await encounterStore.updateEncounterStatus('finished', { finished_at: new Date().toISOString() })
  if (ok) snackbarStore.success(t('encounters.combatEnded'))
}

async function resetEncounter() {
  const ok = await encounterStore.updateEncounterStatus('setup', { round: 0, current_turn_index: 0, finished_at: null })
  if (ok) snackbarStore.success(t('encounters.encounterReset'))
}

function onSelectTile(index: number) {
  if (!encounter.value || !isCombat.value) return
  encounterStore.updateEncounterStatus(encounter.value.status, { current_turn_index: index })
}

function statusColor(status: string) {
  switch (status) {
    case 'setup': return 'grey'
    case 'initiative': return 'info'
    case 'active': return 'success'
    case 'finished': return 'default'
    default: return 'grey'
  }
}
</script>

<style scoped>
.enc-title {
  min-width: 0;
  overflow-wrap: anywhere;
}
.combat-notepad {
  position: fixed;
  right: 24px;
  bottom: 24px;
  width: min(520px, calc(100vw - 48px));
  z-index: 1500;
}
</style>
