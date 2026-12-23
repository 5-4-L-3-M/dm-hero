<template>
  <v-container :fluid="boardTab !== 'overview'" :class="{ 'pa-0': boardTab !== 'overview' }">
    <!-- Per-theme dashboard ambience (#322) — picks the right animation for the
         active theme; self-gates on theme + the "Spielereien" setting. -->
    <ClientOnly>
      <SharedDashboardAmbient />
    </ClientOnly>

    <!-- Redirect to campaigns if no campaign selected -->
    <div v-if="!activeCampaignId" class="text-center py-16 position-relative content-above">
      <v-icon icon="mdi-sword-cross" size="64" class="mb-4" color="primary" />
      <h2 class="text-headline-large mb-4">
        {{ $t('dashboard.noCampaign.title') }}
      </h2>
      <p class="text-body-large text-medium-emphasis mb-6">
        {{ $t('dashboard.noCampaign.description') }}
      </p>
      <v-btn color="primary" size="large" to="/campaigns" prepend-icon="mdi-arrow-right">
        {{ $t('dashboard.noCampaign.button') }}
      </v-btn>
    </div>

    <div v-else class="position-relative content-above">
      <ClientOnly>
        <DashboardConnectAiDialog v-model:show="showConnectAi" />
      </ClientOnly>

      <!-- Your own dashboards beside the classic overview -->
      <DashboardTabs v-model="boardTab" class="mb-3 board-tabs">
        <v-btn
          v-if="boardTab !== 'overview'"
          size="small"
          :variant="arranging ? 'flat' : 'tonal'"
          :color="arranging ? 'primary' : undefined"
          :prepend-icon="arranging ? 'mdi-check' : 'mdi-view-grid-plus-outline'"
          @click="arranging = !arranging"
        >
          {{ arranging ? $t('dashboardBoards.done') : $t('dashboardBoards.arrange') }}
        </v-btn>
      </DashboardTabs>

      <BoardGrid
        v-if="boardTab !== 'overview' && dash.tabs.length && campaignStore.activeCampaignIdNumber"
        :key="boardTab"
        v-model:arranging="arranging"
        :board="boardTab"
        :campaign-id="campaignStore.activeCampaignIdNumber"
        :sessions="sessions"
      />

      <DashboardOverview
        v-if="boardTab === 'overview' && campaignStore.activeCampaignIdNumber"
        :campaign-id="campaignStore.activeCampaignIdNumber"
        :name="activeCampaignName ?? ''"
        :maps="maps"
        :sessions="sessions.length"
        :minutes="totalPlaytimeMinutes"
        :days="daysSinceFirstSession"
        @ai="showConnectAi = true"
        @export="showExportDialog = true"
        @import="showImportDialog = true"
        @copy="showCopyDialog = true"
      />
    </div>

    <!-- Export Dialog -->
    <CampaignExportDialog
      v-if="activeCampaignId"
      v-model="showExportDialog"
      :campaign-id="campaignStore.activeCampaignIdNumber!"
    />

    <!-- Import Dialog -->
    <CampaignImportDialog
      v-model="showImportDialog"
      @imported="onCampaignImported"
    />

    <!-- Copy to Campaign Dialog -->
    <CopyToCampaignDialog
      v-if="activeCampaignId"
      v-model="showCopyDialog"
      :current-campaign-id="campaignStore.activeCampaignIdNumber!"
    />
  </v-container>
</template>

<script setup lang="ts">
import type { CampaignMap } from '~~/types/map'
import CampaignExportDialog from '~/components/campaigns/CampaignExportDialog.vue'
import CampaignImportDialog from '~/components/campaigns/CampaignImportDialog.vue'
import CopyToCampaignDialog from '~/components/entities/CopyToCampaignDialog.vue'
import BoardGrid from '~/components/dashboard/board/BoardGrid.vue'
import DashboardTabs from '~/components/dashboard/board/DashboardTabs.vue'

interface Session {
  id: number
  session_number: number | null
  title: string
  date: string | null
  summary: string | null
  duration_minutes: number | null
  in_game_year_start: number | null
  in_game_month_start: number | null
  in_game_day_start: number | null // Day of month (1-31)
  in_game_year_end: number | null
  in_game_month_end: number | null
  in_game_day_end: number | null // Day of month (1-31)
}

const router = useRouter()
const campaignStore = useCampaignStore()
const entitiesStore = useEntitiesStore()
const notesStore = useNotesStore()
const pinboardStore = usePinboardStore()
const inGameCalendar = useInGameCalendar()

// Campaign state
const activeCampaignId = computed(() => campaignStore.activeCampaignId)
const activeCampaignName = useCookie('activeCampaignName')

// Which dashboard is showing; remembered on this computer
const BOARD_KEY = 'dmhero.dashboardTab'
const dash = useDashboardStore()
const boardTab = ref<string>('overview')
const arranging = ref(false)
onMounted(() => {
  try {
    boardTab.value = localStorage.getItem(BOARD_KEY) || 'overview'
  }
  catch {
    // storage blocked — start on the overview
  }
})
watch(boardTab, (v) => {
  arranging.value = false
  try {
    localStorage.setItem(BOARD_KEY, v)
  }
  catch {
    // storage blocked
  }
})
// The remembered tab may be gone, or belong to another campaign
watch(() => dash.tabs, (tabs) => {
  if (tabs.length && !tabs.some(x => x.id === boardTab.value)) boardTab.value = tabs[0]!.id
})

// Something else changed the data (Claude, the connector): load again, quietly
const { version: liveVersion } = useLiveRefresh()
watch(liveVersion, () => fetchDashboardData())

// Data state
const sessions = ref<Session[]>([])
const maps = ref<CampaignMap[]>([])

// Dialogs
const showConnectAi = ref(false)
const showExportDialog = ref(false)
const showImportDialog = ref(false)
const showCopyDialog = ref(false)

function onCampaignImported(_campaignId: number) {
  // Refresh the page after import
  router.push('/')
}

// Computed: total playtime
const totalPlaytimeMinutes = computed(() => {
  return sessions.value.reduce((sum, s) => sum + (s.duration_minutes || 0), 0)
})

// Computed: total campaign days based on session dates (first to last session)
// Recalculates absolute days using current calendar config to handle leap year changes
const daysSinceFirstSession = computed(() => {
  const cal = inGameCalendar.calendarData.value
  if (!cal) return null

  // Find sessions with complete in-game dates (year/month/day)
  const sessionsWithDate = sessions.value.filter(
    s =>
      s.in_game_year_start !== null
      && s.in_game_month_start !== null
      && s.in_game_day_start !== null,
  )

  if (sessionsWithDate.length === 0) return null

  // Recalculate absolute days using current calendar config
  const absoluteDays = sessionsWithDate.map(s =>
    inGameCalendar.dateToAbsoluteDay(
      s.in_game_year_start!,
      s.in_game_month_start!,
      s.in_game_day_start!,
      cal,
    ),
  )

  const firstSessionDay = Math.min(...absoluteDays)
  const lastSessionDay = Math.max(...absoluteDays)

  // Return the span between first and last session
  return lastSessionDay - firstSessionDay
})

// Fetch all dashboard data
async function fetchDashboardData() {
  if (!activeCampaignId.value) return

  const campaignId = Number(activeCampaignId.value)

  // Fetch all data in parallel
  await Promise.all([
    dash.loadTabs(campaignId),

    // Entities (from store)
    entitiesStore.fetchNPCs(campaignId),
    entitiesStore.fetchLocations(campaignId),
    entitiesStore.fetchItems(campaignId),
    entitiesStore.fetchFactions(campaignId),
    entitiesStore.fetchLore(campaignId),
    entitiesStore.fetchPlayers(campaignId),
    entitiesStore.fetchGroups(campaignId),

    // Notes (from store)
    notesStore.fetchNotes(campaignId),

    // Pinboard (from store)
    pinboardStore.fetchPins(campaignId),

    // Sessions (direct fetch)
    fetchSessions(campaignId),

    // Maps (direct fetch)
    fetchMaps(campaignId),

    // Calendar (direct fetch)
    inGameCalendar.loadCalendar(),
  ])
}

async function fetchSessions(campaignId: number) {
  try {
    sessions.value = await $fetch<Session[]>('/api/sessions', {
      query: { campaignId },
    })
  }
  catch (error) {
    console.error('Failed to fetch sessions:', error)
    sessions.value = []
  }
}

async function fetchMaps(campaignId: number) {
  try {
    maps.value = await $fetch<CampaignMap[]>('/api/maps', {
      query: { campaignId },
    })
  }
  catch (error) {
    console.error('Failed to fetch maps:', error)
    maps.value = []
  }
}

// Initialize
onMounted(() => {
  campaignStore.initFromCookie()
  if (activeCampaignId.value) {
    fetchDashboardData()
  }
})

// Watch for campaign changes
watch(activeCampaignId, (newId) => {
  if (newId) {
    fetchDashboardData()
  }
})
</script>

<style scoped>
/* Lift the dashboard content above the fixed ambient particle layer (z-index 0)
   so the per-theme ambience stays behind the cards, showing only in the gaps.
   position MUST be set here — z-index has no effect on static elements. */
.content-above {
  position: relative;
  z-index: 1;
}

.board-tabs {
  position: relative;
  z-index: 2;
}
</style>
