<template>
  <div>
    <!-- One bar: the month, today, and what you can do -->
    <div class="cal-bar">
      <template v-if="isConfigured">
        <template v-if="!yearOpen">
          <button type="button" class="bare cal-nav" :aria-label="$t('calendar.prevMonth')" @click="prevMonth"><v-icon>mdi-chevron-left</v-icon></button>
          <h1 class="cal-month">{{ currentMonthName }}</h1>
          <button type="button" class="bare cal-nav" :aria-label="$t('calendar.nextMonth')" @click="nextMonth"><v-icon>mdi-chevron-right</v-icon></button>
        </template>
        <span class="cal-year" :class="{ 'cal-year--open': yearOpen }">
          <button type="button" class="bare cal-nav cal-nav--small" :aria-label="$t('calendar.prevYear')" @click="prevYear"><v-icon size="16">mdi-chevron-left</v-icon></button>
          <component :is="yearOpen ? 'h1' : 'span'">{{ viewYear }} {{ calendarConfig.config.era_name }}</component>
          <button type="button" class="bare cal-nav cal-nav--small" :aria-label="$t('calendar.nextYear')" @click="nextYear"><v-icon size="16">mdi-chevron-right</v-icon></button>
          <v-chip v-if="isLeapYear(viewYear)" size="x-small" color="info">{{ $t('calendar.isLeapYear') }}</v-chip>
        </span>
        <span class="cal-views" role="group">
          <button type="button" class="bare" :aria-pressed="!yearOpen" @click="yearOpen = false"><v-icon size="16">mdi-calendar-month</v-icon>{{ $t('calendar.month') }}</button>
          <button type="button" class="bare" :aria-pressed="yearOpen" @click="yearOpen = true"><v-icon size="16">mdi-view-grid</v-icon>{{ $t('calendar.year') }}</button>
        </span>
        <span class="cal-today">
          <button type="button" class="bare cal-today__day" :title="$t('calendar.today')" @click="goToday"><v-icon size="16">mdi-calendar-today</v-icon>{{ currentDateFormatted }}</button>
          <button type="button" class="bare cal-today__next" :disabled="advancingDay" :aria-label="$t('calendar.advanceDay')" @click="advanceDay">
            <v-icon size="18">mdi-chevron-right</v-icon>
            <v-tooltip activator="parent" location="bottom">{{ $t('calendar.advanceDay') }}</v-tooltip>
          </button>
        </span>
        <span v-for="moonPhase in currentMoonPhases" :key="moonPhase.name" class="cal-moon">
          <v-icon size="18" :style="{ color: tone(getMoonColor(moonPhase.name)) }">{{ getMoonIconForPhase(moonPhase.phaseIndex) }}</v-icon>
          <v-tooltip activator="parent" location="bottom">{{ moonPhase.name }}: {{ moonPhase.phase }}</v-tooltip>
        </span>
      </template>
      <h1 v-else class="cal-month">{{ $t('calendar.title') }}</h1>
      <v-spacer />
      <template v-if="isConfigured">
        <button type="button" class="bare cal-toggle" :class="{ 'cal-toggle--on': showSessions }" :aria-pressed="showSessions" @click="showSessions = !showSessions">
          <v-icon size="16">mdi-book-open-page-variant</v-icon>{{ $t('calendar.sessions') }}
        </button>
        <!-- Whose weather the days show -->
        <v-menu v-if="climateZonesList.length && !yearOpen">
          <template #activator="{ props: menuProps }">
            <button v-bind="menuProps" type="button" class="bare cal-toggle"><v-icon size="16" :color="activeClimateZone?.color || undefined">{{ activeClimateZone?.icon || 'mdi-earth' }}</v-icon>{{ activeClimateZone?.name || $t('calendar.noClimateZone') }}<v-icon size="16">mdi-menu-down</v-icon></button>
          </template>
          <v-list density="compact" min-width="220">
            <v-list-item :title="$t('calendar.noClimateZone')" prepend-icon="mdi-cancel" :active="!activeClimateZoneId" @click="setActiveClimateZone(null)" />
            <v-divider />
            <v-list-item v-for="zone in climateZonesList" :key="zone.id" :title="zone.name" :prepend-icon="zone.icon || 'mdi-earth'" :active="activeClimateZoneId === zone.id" @click="setActiveClimateZone(zone.id)" />
          </v-list>
        </v-menu>
        <v-btn v-if="!yearOpen" icon variant="text" size="small" :loading="generatingWeather" :disabled="!canGenerateWeather" :aria-label="$t('calendar.weather.generate')" @click="generateWeatherForMonth">
          <v-icon>mdi-weather-partly-cloudy</v-icon>
          <v-tooltip activator="parent" location="bottom">{{ weatherDisabledReason || $t('calendar.weather.generate') }}</v-tooltip>
        </v-btn>
      </template>
      <v-btn icon variant="text" size="small" :aria-label="$t('calendar.settings')" @click="openSettingsDialog">
        <v-icon>mdi-cog</v-icon>
        <v-tooltip activator="parent" location="bottom">{{ $t('calendar.settings') }}</v-tooltip>
      </v-btn>
      <!-- Between sessions: days pass, factions move, talk goes round -->
      <v-btn size="small" color="primary" :variant="passing ? 'flat' : 'tonal'" prepend-icon="mdi-earth" :aria-pressed="passing" @click="passing = !passing">{{ $t('bigWorld.turn.open') }}</v-btn>
      <v-btn v-if="isConfigured" size="small" color="primary" variant="flat" prepend-icon="mdi-plus" @click="newEvent(selectedDay)">{{ $t('calendar.newEvent') }}</v-btn>
    </div>

    <v-card v-if="passing && campaignStore.activeCampaignIdNumber" class="pa-5 mb-4" border flat>
      <WorldTurn :campaign-id="campaignStore.activeCampaignIdNumber" />
    </v-card>

    <!-- Calendar not configured -->
    <v-card v-if="!isConfigured" class="pa-8 text-center">
      <v-icon size="64" color="grey">mdi-calendar-blank</v-icon>
      <h2 class="text-headline-medium mt-4">{{ $t('calendar.notConfigured') }}</h2>
      <p class="text-medium-emphasis mt-2">{{ $t('calendar.notConfiguredHint') }}</p>
      <v-btn color="primary" class="mt-4" @click="openSettingsDialog">
        {{ $t('calendar.setup') }}
      </v-btn>
    </v-card>

    <!-- Calendar View -->
    <template v-else>
      <!-- Month Navigation -->
      <CalendarSeasonYear v-if="seasons.length" :seasons="seasons" :month-days="yearMonthDays" :months="calendarConfig.months.map(m => m.name)" :today="viewYear === calendarConfig.config.current_year ? calendarConfig.config : null" :view-month="yearOpen ? null : viewMonth" class="mb-3" @go="goToMonth" />
      <CalendarYearView v-if="yearOpen" :months="yearMonths" :columns="calendarConfig.weekdays.length" :picked="selectedDay ? { month: viewMonth, day: selectedDay } : null" @month="goToMonth" @day="openDay" />
      <v-card v-else class="calendar-card" border flat>
        <!-- Season Background Image -->
        <div
          v-if="seasonBackgroundUrl"
          class="season-background"
          :style="{ backgroundImage: `url(${seasonBackgroundUrl})` }"
        />
        <!-- Weekday Headers -->
        <v-card-text class="pa-2">
          <div class="calendar-grid" :style="calendarGridStyle">
            <div
              v-for="weekday in calendarConfig.weekdays"
              :key="weekday.id"
              class="calendar-header"
            >
              {{ weekday.name }}
            </div>

            <!-- Empty cells before first day -->
            <div
              v-for="n in getFirstDayOffset()"
              :key="'empty-' + n"
              class="calendar-day empty"
            />

            <!-- Days -->
            <div
              v-for="day in currentMonthDays"
              :key="day"
              class="calendar-day"
              :class="{
                'is-today': isToday(day),
                'is-selected': selectedDay === day,
                'has-events': getEventsForDay(day).length > 0,
                'has-sessions': dayHasSessions(day),
              }"
              @click="selectDay(day)"
            >
              <div class="d-flex justify-space-between align-start">
                <div class="day-number">{{ day }}</div>
                <div class="d-flex align-center ga-1">
                  <!-- Weather Icon -->
                  <v-tooltip v-if="getWeatherForDay(day)" location="top">
                    <template #activator="{ props: weatherProps }">
                      <span v-bind="weatherProps"><SharedSky :sky="look('weather', getWeatherForDay(day)!.weather_type).sky" :color="look('weather', getWeatherForDay(day)!.weather_type).color" :width="28" lit /></span>
                    </template>
                    <div>
                      {{ look('weather', getWeatherForDay(day)!.weather_type).label }}
                      <span v-if="getWeatherForDay(day)!.temperature !== null">
                        ({{ formatTemp(getWeatherForDay(day)!.temperature) }})
                      </span>
                    </div>
                  </v-tooltip>
                  <!-- Moon Phases -->
                  <div v-if="calendarConfig.moons.length > 0" class="moon-phase">
                    <v-icon
                      v-for="moonPhase in getMoonPhasesForDay(day)"
                      :key="moonPhase.name"
                      size="14"
                      :style="{ color: tone(getMoonColor(moonPhase.name)) }"
                      :title="moonPhase.name + ': ' + moonPhase.phase"
                    >
                      {{ getMoonIconForPhase(moonPhase.phaseIndex) }}
                    </v-icon>
                  </div>
                </div>
              </div>

              <!-- The day a season begins -->
              <span v-if="seasonStarting(day)" class="day-season" :style="{ '--ev': tone(seasonLook(seasonStarting(day)!).color) }">
                <v-icon size="14">{{ seasonLook(seasonStarting(day)!).icon }}</v-icon><span>{{ seasonStarting(day)!.name }}</span>
                <v-tooltip activator="parent" location="top">{{ $t('calendar.seasonBegins', { name: seasonStarting(day)!.name }) }}</v-tooltip>
              </span>

              <!-- What's on: icon and short title. Hover = a peek, click = the card -->
              <button
                v-for="session in getSessionsForDay(day).slice(0, 2)"
                :key="`s${session.id}`"
                type="button"
                class="bare day-line"
                :class="{ 'day-line--on': !session.isStart }"
                :style="{ '--ev': tone(SESSION_COLOR) }"
                @click.stop="goToSession(session)"
              >
                <v-icon size="13">{{ session.isStart ? 'mdi-book-open-page-variant' : 'mdi-arrow-right' }}</v-icon>
                <span>{{ session.isStart ? `#${session.session_number ?? ''} ${session.title}` : $t('calendar.sessionContinues', { number: session.session_number }) }}</span>
                <v-tooltip activator="parent" location="top" content-class="cal-peek" max-width="300">
                  <b>#{{ session.session_number }} {{ session.title }}</b>
                  <p v-if="session.summary">{{ short(session.summary) }}</p>
                </v-tooltip>
              </button>
              <button
                v-for="event in getEventsForDay(day).slice(0, room(day))"
                :key="event.id"
                type="button"
                class="bare day-line"
                :class="{ 'day-line--open': opened?.id === event.id }"
                :style="{ '--ev': tone(eventLook(event).color) }"
                @click.stop="openEvent(event, $event)"
              >
                <v-icon size="13">{{ eventLook(event).icon }}</v-icon>
                <span>{{ event.title }}</span>
                <v-tooltip activator="parent" location="top" content-class="cal-peek" max-width="300" :disabled="opened?.id === event.id">
                  <b :style="{ color: tone(eventLook(event).color) }"><v-icon size="15">{{ eventLook(event).icon }}</v-icon> {{ event.title }}</b>
                  <p v-if="event.description">{{ short(event.description) }}</p>
                  <CalendarEventPeople v-if="event.linked_entities?.length" :people="event.linked_entities.slice(0, 4)" plain />
                </v-tooltip>
              </button>
              <span v-if="hiddenOn(day)" class="day-more">+{{ hiddenOn(day) }}</span>
            </div>
          </div>
        </v-card-text>
      </v-card>

      <!-- One event, right where it was clicked -->
      <v-menu v-model="cardOpen" :target="cardAt" :close-on-content-click="false" :persistent="cardEditing" location="end center" offset="8" max-width="400">
        <CalendarEventCard v-if="opened" :key="opened.id" :event="opened" :draft="{ year: viewYear, month: viewMonth, day: 1 }" :campaign-id="campaignId" :month-options="monthOptions" closable class="cal-card" @editing="cardEditing = $event" @saved="loadEvents" @close="closeCard" />
      </v-menu>

      <!-- Everything on one day -->
      <SharedSidePage v-if="isConfigured" :model-value="!!selectedDay" :title="`${selectedDay ?? ''} ${currentMonthName}`" icon="mdi-calendar" @update:model-value="v => { if (!v) selectedDay = null }">
        <div v-if="selectedDay" class="day-panel">
          <header class="day-panel__head">
            <span class="day-panel__n">{{ selectedDay }}</span>
            <span class="day-panel__date">
              <b>{{ currentMonthName }}</b>
              <small>{{ weekdayOf(selectedDay) }} · {{ viewYear }}</small>
            </span>
          </header>
          <div class="day-panel__row">
            <button type="button" class="bare cal-toggle" @click="openWeatherDialog(selectedDay)">
              <SharedSky v-if="getWeatherForDay(selectedDay)" :sky="look('weather', getWeatherForDay(selectedDay)!.weather_type).sky" :color="look('weather', getWeatherForDay(selectedDay)!.weather_type).color" :width="30" lit />
              <v-icon v-else size="16">mdi-weather-cloudy</v-icon>
              <template v-if="getWeatherForDay(selectedDay)">
                {{ look('weather', getWeatherForDay(selectedDay)!.weather_type).label }}
                <template v-if="getWeatherForDay(selectedDay)!.temperature !== null">{{ formatTemp(getWeatherForDay(selectedDay)!.temperature) }}</template>
              </template>
              <template v-else>{{ $t('calendar.weather.noWeather') }}</template>
              <v-icon size="14">mdi-pencil</v-icon>
            </button>
            <span v-if="selectedSeason" class="cal-moon"><v-icon size="18" :style="{ color: tone(seasonLook(selectedSeason).color) }">{{ seasonLook(selectedSeason).icon }}</v-icon><small>{{ selectedSeason.name }}</small></span>
            <span v-for="m in getMoonPhasesForDay(selectedDay)" :key="m.name" class="cal-moon"><v-icon size="16" :style="{ color: tone(getMoonColor(m.name)) }">{{ getMoonIconForPhase(m.phaseIndex) }}</v-icon><small>{{ m.phase }}</small></span>
          </div>

          <button v-for="session in selectedDaySessions" :key="`s${session.id}`" type="button" class="bare day-session" :style="{ '--ev': tone(SESSION_COLOR) }" @click="goToSession(session)">
            <span class="day-session__n">#{{ session.session_number }}</span>
            <span class="day-session__text"><b>{{ session.title }}</b><small v-if="session.summary">{{ short(session.summary) }}</small></span>
            <v-icon size="18">mdi-chevron-right</v-icon>
          </button>
          <CalendarEventCard v-for="event in selectedDayEvents" :key="event.id" :event="event" :draft="{ year: viewYear, month: viewMonth, day: selectedDay }" :campaign-id="campaignId" :month-options="monthOptions" @saved="loadEvents" />
          <CalendarEventCard v-if="adding" :key="`new${selectedDay}`" :draft="{ year: viewYear, month: viewMonth, day: selectedDay }" :campaign-id="campaignId" :month-options="monthOptions" @saved="loadEvents" @close="adding = false" />
          <p v-else-if="!selectedDayEvents.length && !selectedDaySessions.length" class="text-body-small text-medium-emphasis mb-0">{{ $t('calendar.noEvents') }}</p>

          <div v-if="!adding" class="day-panel__row">
            <v-btn size="small" variant="flat" color="primary" prepend-icon="mdi-plus" @click="adding = true">{{ $t('calendar.newEvent') }}</v-btn>
            <v-btn size="small" variant="tonal" prepend-icon="mdi-book-plus" @click="createSessionOnDay(selectedDay)">{{ $t('calendar.newSession') }}</v-btn>
            <v-btn v-if="!isSelectedDayToday" size="small" variant="text" prepend-icon="mdi-calendar-today" @click="showSetTodayDialog = true">{{ $t('calendar.setAsToday') }}</v-btn>
          </div>
        </div>
      </SharedSidePage>
    </template>

    <!-- Settings Dialog -->
    <CalendarSettingsDialog
      v-model="showSettingsDialog"
      v-model:form="settingsForm"
      v-model:seasons="editingSeasons"
      :saving="saving"
      @save="saveSettings"
      @reset="handleCalendarReset"
    />

    <!-- Calendar Structure Change Warning Dialog -->
    <v-dialog v-model="showStructureWarning" max-width="600" persistent>
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="warning">mdi-alert</v-icon>
          {{ $t('calendar.structureChangeWarning') }}
        </v-card-title>
        <v-card-text>
          <v-alert type="warning" variant="tonal" class="mb-4">
            {{ $t('calendar.structureChangeInfo') }}
          </v-alert>

          <!-- Affected Events -->
          <div v-if="validationResult?.affectedEvents.length" class="mb-4">
            <div class="text-title-small mb-2">
              <v-icon size="18" class="mr-1">mdi-calendar</v-icon>
              {{ $t('calendar.affectedEvents', { count: validationResult.affectedEvents.length }) }}
            </div>
            <v-list density="compact" class="bg-surface-variant rounded">
              <v-list-item v-for="evt in validationResult.affectedEvents.slice(0, 5)" :key="evt.id">
                <template #prepend>
                  <v-icon size="small" color="warning">mdi-calendar-alert</v-icon>
                </template>
                <v-list-item-title>{{ evt.title }}</v-list-item-title>
                <v-list-item-subtitle>
                  {{ evt.issue === 'month_deleted' ? $t('calendar.monthDeleted') : $t('calendar.dayOverflow') }}
                  ({{ $t('calendar.month') }} {{ evt.month }}, {{ $t('calendar.day') }} {{ evt.day }})
                </v-list-item-subtitle>
              </v-list-item>
              <v-list-item v-if="validationResult.affectedEvents.length > 5">
                <v-list-item-title class="text-medium-emphasis">
                  ... {{ $t('calendar.andMore', { count: validationResult.affectedEvents.length - 5 }) }}
                </v-list-item-title>
              </v-list-item>
            </v-list>
            <div class="text-body-small text-medium-emphasis mt-1">
              {{ $t('calendar.eventsWillBeMoved') }}
            </div>
          </div>

          <!-- Affected Sessions -->
          <div v-if="validationResult?.affectedSessions.length">
            <div class="text-title-small mb-2">
              <v-icon size="18" class="mr-1">mdi-book-open-page-variant</v-icon>
              {{ $t('calendar.affectedSessions', { count: validationResult.affectedSessions.length }) }}
            </div>
            <v-list density="compact" class="bg-surface-variant rounded">
              <v-list-item v-for="sess in validationResult.affectedSessions.slice(0, 5)" :key="sess.id">
                <template #prepend>
                  <v-icon size="small" color="warning">mdi-book-alert</v-icon>
                </template>
                <v-list-item-title>
                  {{ sess.session_number ? `#${sess.session_number}: ` : '' }}{{ sess.title }}
                </v-list-item-title>
                <v-list-item-subtitle>{{ $t('calendar.sessionDayOverflow') }}</v-list-item-subtitle>
              </v-list-item>
              <v-list-item v-if="validationResult.affectedSessions.length > 5">
                <v-list-item-title class="text-medium-emphasis">
                  ... {{ $t('calendar.andMore', { count: validationResult.affectedSessions.length - 5 }) }}
                </v-list-item-title>
              </v-list-item>
            </v-list>
            <div class="text-body-small text-medium-emphasis mt-1">
              {{ $t('calendar.sessionsWillBeReset') }}
            </div>
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="cancelStructureChange">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="warning" :loading="saving" @click="confirmStructureChange">
            {{ $t('calendar.saveAnyway') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Set as Today Confirmation Dialog -->
    <v-dialog v-model="showSetTodayDialog" max-width="450">
      <v-card>
        <v-card-title class="d-flex align-center ga-2">
          <v-icon color="warning">mdi-calendar-today</v-icon>
          {{ $t('calendar.setAsToday') }}
        </v-card-title>
        <v-card-text>
          <p class="mb-3">{{ $t('calendar.setAsTodayConfirm', { date: `${selectedDay}. ${currentMonthName} ${viewYear}` }) }}</p>

          <v-alert v-if="isSelectedDayInPast" type="warning" variant="tonal" class="mb-0">
            <strong>{{ $t('calendar.goingBackInTime') }}</strong><br />
            {{ $t('calendar.goingBackInTimeHint') }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="showSetTodayDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="warning" :loading="settingToday" @click="confirmSetAsToday">
            {{ $t('calendar.confirmSetAsToday') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Weather Edit Dialog -->
    <CalendarWeatherDialog
      v-model:show="showWeatherDialog"
      :campaign-id="campaignStore.activeCampaignId || 0"
      :zone-id="activeClimateZoneId"
      :year="viewYear"
      :month="viewMonth"
      :day="weatherDialogDay || 1"
      :month-name="currentMonthName"
      :weather="weatherDialogDay ? getWeatherForDay(weatherDialogDay) : null"
      @saved="onWeatherSaved"
      @cleared="onWeatherCleared"
    />

    <!-- Weather Overwrite Confirmation Dialog -->
    <v-dialog v-model="showWeatherOverwriteDialog" max-width="450">
      <v-card>
        <v-card-title>
          <v-icon start color="warning">mdi-alert</v-icon>
          {{ $t('calendar.weather.overwriteTitle') }}
        </v-card-title>
        <v-card-text>
          {{ $t('calendar.weather.overwriteWarning', { count: weather.size }) }}
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn @click="showWeatherOverwriteDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="warning" @click="confirmWeatherOverwrite">
            {{ $t('calendar.weather.overwriteConfirm') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import type { CalendarSeason } from '~~/types/calendar'
import { seasonLook, seasonOn } from '~~/types/seasons'
import { SESSION_COLOR, eventLook, type CalendarEvent } from '~/utils/calendarEvents'
import type { YearMonth } from '~/utils/calendarYear'
import { summaryText } from '~/composables/useSessionPlan'
import { useSnackbarStore } from '~/stores/snackbar'

interface CalendarMonth {
  id?: number
  name: string
  days: number
  sort_order: number
}

interface CalendarWeekday {
  id?: number
  name: string
  sort_order: number
}

interface CalendarMoon {
  id?: number
  name: string
  cycle_days: number
  full_moon_duration: number
  new_moon_duration: number
  phase_offset: number
}

interface CalendarSession {
  id: number
  session_number: number | null
  title: string
  summary: string | null
  in_game_year_start: number | null
  in_game_month_start: number | null
  in_game_day_start: number | null // Day of month (1-31)
  in_game_year_end: number | null
  in_game_month_end: number | null
  in_game_day_end: number | null // Day of month (1-31)
  date: string | null
  duration_minutes: number | null
  attendance_count: number
  mentions_count: number
}

interface CalendarConfig {
  config: {
    current_year: number
    current_month: number
    current_day: number
    era_name: string
    leap_year_interval: number
    leap_year_month: number
    leap_year_extra_days: number
  }
  months: CalendarMonth[]
  weekdays: CalendarWeekday[]
  moons: CalendarMoon[]
}

const { t } = useI18n()
const { formatTemp } = useUnits()
const campaignStore = useCampaignStore()
const snackbarStore = useSnackbarStore()

// State
const calendarConfig = ref<CalendarConfig>({
  config: {
    current_year: 1,
    current_month: 1,
    current_day: 1,
    era_name: '',
    leap_year_interval: 0,
    leap_year_month: 1,
    leap_year_extra_days: 1,
  },
  months: [],
  weekdays: [],
  moons: [],
})
const events = ref<CalendarEvent[]>([])
const sessions = ref<CalendarSession[]>([])
const seasons = ref<CalendarSeason[]>([])

// Weather
interface CalendarWeather {
  id: number
  campaign_id: number
  year: number
  month: number
  day: number
  weather_type: string
  temperature: number | null
  notes: string | null
}
const weather = ref<Map<number, CalendarWeather>>(new Map()) // day -> weather
const generatingWeather = ref(false)

// ----------------------------------------------------------------------------
// Climate zones quick-switch (slice 5)
// ----------------------------------------------------------------------------
interface ClimateZoneSummary {
  id: number
  name: string
  color: string | null
  icon: string | null
}
const climateZonesList = ref<ClimateZoneSummary[]>([])
const activeClimateZoneId = ref<number | null>(null)
const activeClimateZone = computed<ClimateZoneSummary | null>(() =>
  activeClimateZoneId.value
    ? (climateZonesList.value.find(z => z.id === activeClimateZoneId.value) ?? null)
    : null,
)

async function loadClimateZonesForSwitch() {
  if (!campaignStore.activeCampaignIdNumber) return
  try {
    const [zones, campaign] = await Promise.all([
      $fetch<ClimateZoneSummary[]>(`/api/campaigns/${campaignStore.activeCampaignIdNumber}/climate-zones`),
      $fetch<{ active_climate_zone_id: number | null }>(`/api/campaigns/${campaignStore.activeCampaignIdNumber}`),
    ])
    climateZonesList.value = zones
    activeClimateZoneId.value = campaign.active_climate_zone_id
  }
  catch (e) {
    console.error('[climate-zones] switcher load failed', e)
  }
}

async function setActiveClimateZone(zoneId: number | null) {
  if (!campaignStore.activeCampaignIdNumber) return
  try {
    await $fetch(`/api/campaigns/${campaignStore.activeCampaignIdNumber}/active-climate-zone`, {
      method: 'PATCH',
      body: { zone_id: zoneId },
    })
    activeClimateZoneId.value = zoneId
    // Switching the viewed zone changes which weather the grid shows.
    await loadWeather()
    snackbarStore.success(
      zoneId === null
        ? t('calendar.climateZoneCleared')
        : t('calendar.climateZoneSwitched', {
            name: climateZonesList.value.find(z => z.id === zoneId)?.name ?? '',
          }),
    )
  }
  catch (e) {
    console.error('[climate-zones] switch failed', e)
    snackbarStore.error(t('calendar.climateZoneError'))
  }
}

const showWeatherOverwriteDialog = ref(false)
const showWeatherDialog = ref(false)
const weatherDialogDay = ref<number | null>(null)
const editingSeasons = ref<CalendarSeason[]>([])
const showSessions = ref(true) // Toggle for session visibility
const viewYear = ref(1)
const viewMonth = ref(1)
const selectedDay = ref<number | null>(null)
const showSettingsDialog = ref(false)
const saving = ref(false)
const advancingDay = ref(false)
const showStructureWarning = ref(false)
const showSetTodayDialog = ref(false)
const settingToday = ref(false)
const validationResult = ref<{
  hasIssues: boolean
  affectedEvents: Array<{ id: number, title: string, month: number, day: number, issue: string }>
  affectedSessions: Array<{ id: number, title: string, session_number: number | null, issue: string }>
} | null>(null)
const router = useRouter()
/** The world turn, opened above the month */
const passing = ref(useRoute().query.pass === '1')

// Settings form
const settingsForm = ref({
  currentYear: 1,
  currentMonth: 1,
  currentDay: 1,
  eraName: '',
  leapYearInterval: 0,
  leapYearMonth: 1,
  leapYearExtraDays: 1,
  months: [] as CalendarMonth[],
  weekdays: [] as CalendarWeekday[],
  moons: [] as CalendarMoon[],
})

const tone = useThemeTone()
const story = useStoryBoardStore()
const campaignId = computed(() => campaignStore.activeCampaignIdNumber ?? 0)
const monthOptions = computed(() => calendarConfig.value.months.map((m, i) => ({ title: m.name, value: i + 1 })))

// The event that was clicked, shown beside it
const openedId = ref<number | null>(null)
const opened = computed(() => events.value.find(e => e.id === openedId.value) ?? null)
const cardOpen = ref(false)
const cardAt = ref<HTMLElement>()
const cardEditing = ref(false)
function openEvent(event: CalendarEvent, click: Event) {
  cardEditing.value = false
  openedId.value = event.id
  cardAt.value = click.currentTarget as HTMLElement
  cardOpen.value = true
}
function closeCard() {
  cardEditing.value = false
  cardOpen.value = false
}
watch(cardOpen, (open) => {
  if (!open) openedId.value = null
})
// A new event is written in the day's panel
const adding = ref(false)
function newEvent(day: number | null) {
  const config = calendarConfig.value.config
  const now = viewYear.value === config.current_year && viewMonth.value === config.current_month ? config.current_day : 1
  selectedDay.value = day ?? now
  nextTick(() => {
    adding.value = true
  })
}

/** Lines that fit in a day: sessions first, then events */
const LINES = 3
const room = (day: number) => {
  const left = LINES - Math.min(2, getSessionsForDay(day).length)
  return getEventsForDay(day).length > left ? left : LINES
}
const hiddenOn = (day: number) => Math.max(0, getSessionsForDay(day).length - 2) + Math.max(0, getEventsForDay(day).length - room(day))
function short(text: string) {
  const plain = summaryText(text)
  return plain.length > 140 ? `${plain.slice(0, 140).trimEnd()}…` : plain
}
function weekdayOf(day: number) {
  const days = calendarConfig.value.weekdays
  return days[(getFirstDayOffset() + day - 1) % days.length]?.name ?? ''
}
async function goToday() {
  const config = calendarConfig.value.config
  if (viewYear.value !== config.current_year || viewMonth.value !== config.current_month) {
    viewYear.value = config.current_year
    viewMonth.value = config.current_month
    await Promise.all([loadEvents(), loadWeather()])
  }
  selectedDay.value = config.current_day
}

// Computed
const isConfigured = computed(() =>
  calendarConfig.value.months.length > 0 && calendarConfig.value.weekdays.length > 0,
)

// Check if weather generation is possible
const canGenerateWeather = computed(() => {
  if (!isConfigured.value) return false
  // Use currentMonthDays which correctly calculates days including leap years
  return currentMonthDays.value > 0
})

// Reason why weather generation is disabled (for tooltip)
const weatherDisabledReason = computed(() => {
  if (!isConfigured.value) {
    return t('calendar.weather.disabledNoCalendar')
  }
  if (currentMonthDays.value <= 0) {
    return t('calendar.weather.disabledNoDays')
  }
  return ''
})

// Check if current month has any weather data
const currentMonthHasWeather = computed(() => {
  return weather.value.size > 0
})

const currentMonthName = computed(() => {
  const month = calendarConfig.value.months[viewMonth.value - 1]
  return month?.name || ''
})

const currentMonthDays = computed(() => {
  return getDaysInMonth(viewMonth.value, viewYear.value)
})

const currentDateFormatted = computed(() => {
  const config = calendarConfig.value.config
  const month = calendarConfig.value.months[config.current_month - 1]
  return `${config.current_day} ${month?.name || ''}`
})

const selectedDayEvents = computed(() => {
  if (!selectedDay.value) return []
  return getEventsForDay(selectedDay.value)
})

const selectedDaySessions = computed(() => {
  if (!selectedDay.value) return []
  return getSessionsForDay(selectedDay.value)
})

// Get moon phases for current date (shown in header)
const currentMoonPhases = computed(() => {
  if (calendarConfig.value.moons.length === 0) return []
  const config = calendarConfig.value.config
  const totalDays = getTotalDays(config.current_year, config.current_month, config.current_day)

  const phases: Array<{ name: string, phase: string, phaseIndex: number }> = []
  for (const moon of calendarConfig.value.moons) {
    const dayInCycle = (totalDays + (moon.phase_offset || 0)) % moon.cycle_days
    const { phaseName, phaseIndex } = calculateMoonPhase(dayInCycle, moon)
    phases.push({ name: moon.name, phase: phaseName, phaseIndex })
  }
  return phases
})

// Dynamic grid style based on weekdays count
const calendarGridStyle = computed(() => {
  // At least 1 weekday is guaranteed by isConfigured check
  const weekdaysCount = calendarConfig.value.weekdays.length || 1
  return {
    // minmax(0, 1fr) (not plain 1fr = minmax(auto, 1fr)) so a day with a long
    // event/session title can't grow its column wider than the others.
    gridTemplateColumns: `repeat(${weekdaysCount}, minmax(0, 1fr))`,
  }
})

// The season of the month in view: today's in the current month, else the one in its middle
const currentSeason = computed(() => {
  const { current_year, current_month, current_day } = calendarConfig.value.config
  const now = viewYear.value === current_year && viewMonth.value === current_month
  return seasonOn(seasons.value, viewMonth.value, now ? current_day : 15)
})
const selectedSeason = computed(() => (selectedDay.value ? seasonOn(seasons.value, viewMonth.value, selectedDay.value) : null))
const seasonStarting = (day: number) => seasons.value.find(s => s.start_month === viewMonth.value && s.start_day === day)
const yearMonthDays = computed(() => calendarConfig.value.months.map((_, i) => getDaysInMonth(i + 1, viewYear.value)))
async function goToMonth(month: number) {
  yearOpen.value = false
  if (month === viewMonth.value) return
  selectedDay.value = null
  viewMonth.value = month
  await loadWeather()
}

// The whole year on one screen
const yearOpen = ref(false)
const yearMonths = computed<YearMonth[]>(() => {
  if (!yearOpen.value) return []
  const week = Math.max(1, calendarConfig.value.weekdays.length)
  let before = getTotalDays(viewYear.value, 1, 1) - 1
  return yearMonthDays.value.map((length, i) => {
    const month = i + 1
    const start = before
    before += length
    return {
      month,
      name: calendarConfig.value.months[i]!.name,
      offset: start % week,
      days: Array.from({ length }, (_, d) => {
        const day = d + 1
        const season = seasonOn(seasons.value, month, day)
        return {
          day,
          weekday: calendarConfig.value.weekdays[(start + d) % week]?.name ?? '',
          today: isToday(day, month),
          season,
          begins: !!season && season.start_month === month && season.start_day === day,
          // A moon is marked on the first day it's full
          moons: calendarConfig.value.moons.filter(m => m.cycle_days > 0 && moonOn(m, start + day).phaseIndex === 4 && moonOn(m, start + d).phaseIndex !== 4).map(m => ({ name: m.name, color: getMoonColor(m.name) })),
          sessions: getSessionsForDay(day, month),
          events: getEventsForDay(day, month),
        }
      }),
    }
  })
})
/** A day of the year opens at the side, and the year stays */
function openDay(month: number, day: number) {
  adding.value = false
  const same = month === viewMonth.value && day === selectedDay.value
  if (month !== viewMonth.value) {
    viewMonth.value = month
    loadWeather()
  }
  selectedDay.value = same ? null : day
}

// Season background image URL
const seasonBackgroundUrl = computed(() => {
  const season = currentSeason.value
  if (!season?.background_image) return null
  return season.background_image
})

// Functions
function getTotalDays(year: number, month: number, day: number): number {
  let total = 0

  // Add days for complete years (accounting for leap years)
  for (let y = 1; y < year; y++) {
    total += getDaysInYear(y)
  }

  // Add days for complete months in current year (accounting for leap years)
  for (let i = 0; i < month - 1; i++) {
    total += getDaysInMonthWithLeap(year, i)
  }

  total += day
  return total
}

// Get total days in a year (accounting for leap years)
function getDaysInYear(year: number): number {
  let totalDays = calendarConfig.value.months.reduce((sum, m) => sum + m.days, 0)
  if (isLeapYear(year)) {
    totalDays += calendarConfig.value.config.leap_year_extra_days
  }
  return totalDays
}

// Get days in a specific month (accounting for leap years)
function getDaysInMonthWithLeap(year: number, monthIndex: number): number {
  const month = calendarConfig.value.months[monthIndex]
  if (!month) return 0
  let days = month.days || 0
  // Safety check: days must be a valid number
  if (isNaN(days) || days < 0) days = 0
  // Add leap year extra days to the designated month
  if (isLeapYear(year) && calendarConfig.value.config.leap_year_month - 1 === monthIndex) {
    days += calendarConfig.value.config.leap_year_extra_days || 0
  }
  return days
}

function getFirstDayOffset(): number {
  if (calendarConfig.value.weekdays.length === 0) return 0
  const totalDays = getTotalDays(viewYear.value, viewMonth.value, 1) - 1
  return totalDays % calendarConfig.value.weekdays.length
}

function isToday(day: number, month = viewMonth.value): boolean {
  const config = calendarConfig.value.config
  return (
    viewYear.value === config.current_year
    && month === config.current_month
    && day === config.current_day
  )
}

// Check if the selected day is the current "today"
const isSelectedDayToday = computed(() => {
  if (!selectedDay.value) return false
  return isToday(selectedDay.value)
})

// Check if selected day is in the past compared to current "today"
const isSelectedDayInPast = computed(() => {
  if (!selectedDay.value) return false
  const config = calendarConfig.value.config
  const selectedAbsoluteDay = getTotalDays(viewYear.value, viewMonth.value, selectedDay.value)
  const todayAbsoluteDay = getTotalDays(config.current_year, config.current_month, config.current_day)
  return selectedAbsoluteDay < todayAbsoluteDay
})

// Set selected day as the new "today"
async function confirmSetAsToday() {
  if (!selectedDay.value) return

  settingToday.value = true
  try {
    await $fetch('/api/calendar/config', {
      method: 'POST',
      body: {
        campaignId: campaignStore.activeCampaignId,
        currentYear: viewYear.value,
        currentMonth: viewMonth.value,
        currentDay: selectedDay.value,
        // Keep other settings
        yearZeroName: t('calendar.yearZeroDefault'),
        eraName: calendarConfig.value.config.era_name,
        leapYearInterval: calendarConfig.value.config.leap_year_interval,
        leapYearMonth: calendarConfig.value.config.leap_year_month,
        leapYearExtraDays: calendarConfig.value.config.leap_year_extra_days,
        months: calendarConfig.value.months,
        weekdays: calendarConfig.value.weekdays,
        moons: calendarConfig.value.moons,
      },
    })
    await loadConfig()
    showSetTodayDialog.value = false
    snackbarStore.success(t('calendar.todaySet'))
  }
  catch (error) {
    console.error('Failed to set today:', error)
    snackbarStore.error(String(error))
  }
  finally {
    settingToday.value = false
  }
}

function getEventsForDay(day: number, month = viewMonth.value): CalendarEvent[] {
  return events.value.filter((e) => {
    if (e.month !== month || e.day !== day) return false
    if (e.is_recurring) return true
    return e.year === viewYear.value
  })
}

// Helper to compare two dates (year, month, day) - returns -1, 0, or 1
function compareDates(y1: number, m1: number, d1: number, y2: number, m2: number, d2: number): number {
  if (y1 !== y2) return y1 < y2 ? -1 : 1
  if (m1 !== m2) return m1 < m2 ? -1 : 1
  if (d1 !== d2) return d1 < d2 ? -1 : 1
  return 0
}

// Get sessions that are active on a specific day (supports multi-day sessions)
function getSessionsForDay(day: number, viewM = viewMonth.value): Array<CalendarSession & { isStart: boolean, isEnd: boolean, isContinuation: boolean }> {
  if (!showSessions.value) return []

  const viewY = viewYear.value

  return sessions.value
    .filter((s) => {
      if (s.in_game_year_start === null || s.in_game_month_start === null || s.in_game_day_start === null) return false

      // Get end date (defaults to start if not set)
      const endY = s.in_game_year_end ?? s.in_game_year_start
      const endM = s.in_game_month_end ?? s.in_game_month_start
      const endD = s.in_game_day_end ?? s.in_game_day_start

      // Check if the current view day is within the session's date range
      const afterStart = compareDates(viewY, viewM, day, s.in_game_year_start, s.in_game_month_start, s.in_game_day_start) >= 0
      const beforeEnd = compareDates(viewY, viewM, day, endY, endM, endD) <= 0

      return afterStart && beforeEnd
    })
    .map((s) => {
      const endY = s.in_game_year_end ?? s.in_game_year_start!
      const endM = s.in_game_month_end ?? s.in_game_month_start!
      const endD = s.in_game_day_end ?? s.in_game_day_start!

      const isStart = viewY === s.in_game_year_start && viewM === s.in_game_month_start && day === s.in_game_day_start
      const isEnd = viewY === endY && viewM === endM && day === endD
      const isContinuation = compareDates(viewY, viewM, day, s.in_game_year_start!, s.in_game_month_start!, s.in_game_day_start!) > 0

      return { ...s, isStart, isEnd, isContinuation }
    })
    .sort((a, b) => (a.session_number ?? 0) - (b.session_number ?? 0))
}

// Check if day has any sessions
function dayHasSessions(day: number): boolean {
  return getSessionsForDay(day).length > 0
}

// Navigate to session page
function goToSession(session: CalendarSession) {
  router.push(`/sessions?highlight=${session.id}`)
}

// Create new session on selected day
function createSessionOnDay(day: number) {
  const absoluteDay = getTotalDays(viewYear.value, viewMonth.value, day)
  router.push(`/sessions?newSession=true&inGameDay=${absoluteDay}`)
}

// Check if year is leap year
function isLeapYear(year: number): boolean {
  const interval = calendarConfig.value.config.leap_year_interval
  if (!interval || interval <= 0) return false
  return year % interval === 0
}

// Calculate moon phase based on day in cycle and moon configuration
function calculateMoonPhase(dayInCycle: number, moon: CalendarMoon): { phaseName: string, phaseIndex: number } {
  const cycle = moon.cycle_days
  const newMoonDays = moon.new_moon_duration || 1
  const fullMoonDays = moon.full_moon_duration || 1

  // Remaining days for the 6 transitional phases
  const remainingDays = cycle - newMoonDays - fullMoonDays
  const transitionPhaseDays = remainingDays / 6

  // Calculate boundaries for each phase
  // Phase order: New Moon -> Waxing Crescent -> First Quarter -> Waxing Gibbous -> Full Moon -> Waning Gibbous -> Last Quarter -> Waning Crescent -> (back to New Moon)
  const boundaries = [
    newMoonDays, // End of New Moon
    newMoonDays + transitionPhaseDays, // End of Waxing Crescent
    newMoonDays + transitionPhaseDays * 2, // End of First Quarter
    newMoonDays + transitionPhaseDays * 3, // End of Waxing Gibbous
    newMoonDays + transitionPhaseDays * 3 + fullMoonDays, // End of Full Moon
    newMoonDays + transitionPhaseDays * 4 + fullMoonDays, // End of Waning Gibbous
    newMoonDays + transitionPhaseDays * 5 + fullMoonDays, // End of Last Quarter
    cycle, // End of Waning Crescent (back to New Moon)
  ]

  const phaseNames = [
    t('calendar.moonPhases.new'),
    t('calendar.moonPhases.waxingCrescent'),
    t('calendar.moonPhases.firstQuarter'),
    t('calendar.moonPhases.waxingGibbous'),
    t('calendar.moonPhases.full'),
    t('calendar.moonPhases.waningGibbous'),
    t('calendar.moonPhases.lastQuarter'),
    t('calendar.moonPhases.waningCrescent'),
  ]

  for (let i = 0; i < boundaries.length; i++) {
    const boundary = boundaries[i]
    if (boundary !== undefined && dayInCycle < boundary) {
      return { phaseName: phaseNames[i] ?? phaseNames[0] ?? '', phaseIndex: i }
    }
  }

  return { phaseName: phaseNames[0] ?? '', phaseIndex: 0 }
}

/** A moon on a day, counted from the start of the calendar */
const moonOn = (moon: CalendarMoon, totalDays: number) => calculateMoonPhase((totalDays + (moon.phase_offset || 0)) % moon.cycle_days, moon)

// Get moon phases for a specific day
function getMoonPhasesForDay(day: number): Array<{ name: string, phase: string, phasePercent: number, phaseIndex: number }> {
  const phases: Array<{ name: string, phase: string, phasePercent: number, phaseIndex: number }> = []
  const totalDays = getTotalDays(viewYear.value, viewMonth.value, day)

  for (const moon of calendarConfig.value.moons) {
    const dayInCycle = (totalDays + (moon.phase_offset || 0)) % moon.cycle_days
    const phasePercent = dayInCycle / moon.cycle_days
    const { phaseName, phaseIndex } = calculateMoonPhase(dayInCycle, moon)

    phases.push({ name: moon.name, phase: phaseName, phasePercent, phaseIndex })
  }

  return phases
}

// Get moon icon based on phase index (0-7)
function getMoonIconForPhase(phaseIndex: number): string {
  const icons = [
    'mdi-moon-new', // 0: New Moon
    'mdi-moon-waxing-crescent', // 1: Waxing Crescent
    'mdi-moon-first-quarter', // 2: First Quarter
    'mdi-moon-waxing-gibbous', // 3: Waxing Gibbous
    'mdi-moon-full', // 4: Full Moon
    'mdi-moon-waning-gibbous', // 5: Waning Gibbous
    'mdi-moon-last-quarter', // 6: Last Quarter
    'mdi-moon-waning-crescent', // 7: Waning Crescent
  ]
  return icons[phaseIndex] ?? 'mdi-moon-new'
}

// Moon colors palette for distinguishing multiple moons
const moonColors = [
  '#C0C0C0', // Silver (default moon)
  '#FFD700', // Gold
  '#E6A8D7', // Pink/Rose
  '#87CEEB', // Sky blue
  '#98FB98', // Pale green
  '#DDA0DD', // Plum
  '#F0E68C', // Khaki
  '#E0FFFF', // Light cyan
]

// Get color for a moon based on its index
function getMoonColor(moonName: string): string {
  const index = calendarConfig.value.moons.findIndex(m => m.name === moonName)
  if (index < 0) return moonColors[0] ?? '#C0C0C0'
  return moonColors[index % moonColors.length] ?? '#C0C0C0'
}

// Get days in month (considering leap year)
function getDaysInMonth(month: number, year: number): number {
  const monthData = calendarConfig.value.months[month - 1]
  if (!monthData) return 0
  let days = monthData.days || 0
  // Safety check: days must be a valid number
  if (isNaN(days) || days < 0) days = 0
  // Add leap day if this is the leap month and it's a leap year
  if (isLeapYear(year) && month === calendarConfig.value.config.leap_year_month) {
    days += calendarConfig.value.config.leap_year_extra_days || 0
  }
  return days
}

function selectDay(day: number) {
  adding.value = false
  selectedDay.value = selectedDay.value === day ? null : day
}

function prevMonth() {
  if (viewMonth.value === 1) {
    viewMonth.value = calendarConfig.value.months.length
    viewYear.value--
  }
  else {
    viewMonth.value--
  }
  selectedDay.value = null
  loadEvents()
  loadWeather()
}

function nextMonth() {
  if (viewMonth.value === calendarConfig.value.months.length) {
    viewMonth.value = 1
    viewYear.value++
  }
  else {
    viewMonth.value++
  }
  selectedDay.value = null
  loadEvents()
  loadWeather()
}

function prevYear() {
  viewYear.value--
  loadEvents()
  loadWeather()
}

function nextYear() {
  viewYear.value++
  loadEvents()
  loadWeather()
}

// Advance the current date by one day
async function advanceDay() {
  advancingDay.value = true
  try {
    const config = calendarConfig.value.config
    let newDay = config.current_day + 1
    let newMonth = config.current_month
    let newYear = config.current_year

    // Check if we need to advance to next month
    const daysInCurrentMonth = getDaysInMonth(newMonth, newYear)
    if (newDay > daysInCurrentMonth) {
      newDay = 1
      newMonth++

      // Check if we need to advance to next year
      if (newMonth > calendarConfig.value.months.length) {
        newMonth = 1
        newYear++
      }
    }

    // Save the new date via API
    await $fetch('/api/calendar/config', {
      method: 'POST',
      body: {
        campaignId: campaignStore.activeCampaignId,
        currentYear: newYear,
        currentMonth: newMonth,
        currentDay: newDay,
        yearZeroName: t('calendar.yearZeroDefault'),
        eraName: config.era_name,
        leapYearInterval: config.leap_year_interval,
        leapYearMonth: config.leap_year_month,
        leapYearExtraDays: config.leap_year_extra_days,
        months: calendarConfig.value.months,
        weekdays: calendarConfig.value.weekdays,
        moons: calendarConfig.value.moons,
      },
    })

    // Reload config to update UI
    await loadConfig()

    // Navigate to new month/year if needed
    viewMonth.value = newMonth
    viewYear.value = newYear
    await loadEvents()
  }
  catch (error) {
    console.error('Failed to advance day:', error)
  }
  finally {
    advancingDay.value = false
  }
}

// Open settings dialog with a deep copy of current config
function openSettingsDialog() {
  // Create deep copy to avoid direct mutation
  settingsForm.value = {
    currentYear: calendarConfig.value.config.current_year,
    currentMonth: calendarConfig.value.config.current_month,
    currentDay: calendarConfig.value.config.current_day,
    eraName: calendarConfig.value.config.era_name || '',
    leapYearInterval: calendarConfig.value.config.leap_year_interval || 0,
    leapYearMonth: calendarConfig.value.config.leap_year_month || 1,
    leapYearExtraDays: calendarConfig.value.config.leap_year_extra_days || 1,
    months: calendarConfig.value.months.map(m => ({ ...m })),
    weekdays: calendarConfig.value.weekdays.map(w => ({ ...w })),
    moons: calendarConfig.value.moons.map(moon => ({ ...moon })),
  }
  // Copy seasons for editing
  editingSeasons.value = seasons.value.map(s => ({ ...s }))
  showSettingsDialog.value = true
}

async function saveSettings() {
  // First validate if there are breaking changes
  const result = await validateCalendarChanges()

  if (result && result.hasIssues) {
    // Show warning dialog
    validationResult.value = result
    showStructureWarning.value = true
    return
  }

  // No issues, save directly
  await doSaveSettings()
}

async function validateCalendarChanges() {
  try {
    const result = await $fetch<{
      hasIssues: boolean
      affectedEvents: Array<{ id: number, title: string, month: number, day: number, issue: string }>
      affectedSessions: Array<{ id: number, title: string, session_number: number | null, issue: string }>
    }>('/api/calendar/validate-changes', {
      method: 'POST',
      body: {
        campaignId: campaignStore.activeCampaignId,
        months: settingsForm.value.months,
      },
    })
    return result
  }
  catch (error) {
    console.error('Failed to validate calendar changes:', error)
    return null
  }
}

function cancelStructureChange() {
  showStructureWarning.value = false
  validationResult.value = null
}

async function confirmStructureChange() {
  // Fix affected data first
  try {
    await $fetch('/api/calendar/fix-affected', {
      method: 'POST',
      body: {
        campaignId: campaignStore.activeCampaignId,
        months: settingsForm.value.months,
      },
    })
  }
  catch (error) {
    console.error('Failed to fix affected data:', error)
  }

  showStructureWarning.value = false
  validationResult.value = null

  // Now save the settings
  await doSaveSettings()
}

async function doSaveSettings() {
  saving.value = true
  try {
    // Save calendar config
    await $fetch('/api/calendar/config', {
      method: 'POST',
      body: {
        campaignId: campaignStore.activeCampaignId,
        currentYear: settingsForm.value.currentYear,
        currentMonth: settingsForm.value.currentMonth,
        currentDay: settingsForm.value.currentDay,
        yearZeroName: t('calendar.yearZeroDefault'),
        eraName: settingsForm.value.eraName,
        leapYearInterval: settingsForm.value.leapYearInterval,
        leapYearMonth: settingsForm.value.leapYearMonth,
        leapYearExtraDays: settingsForm.value.leapYearExtraDays,
        months: settingsForm.value.months,
        weekdays: settingsForm.value.weekdays,
        moons: settingsForm.value.moons,
      },
    })

    // Save seasons
    await saveSeasons()

    await loadConfig()
    await loadSeasons()
    await loadEvents()
    await loadSessions()
    showSettingsDialog.value = false
  }
  catch (error) {
    console.error('Failed to save calendar config:', error)
  }
  finally {
    saving.value = false
  }
}

async function saveSeasons() {
  const campaignId = campaignStore.activeCampaignId
  if (!campaignId) return

  // Find deleted seasons (in original but not in editing)
  const editingIds = new Set(editingSeasons.value.filter(s => s.id > 0).map(s => s.id))
  const deletedSeasons = seasons.value.filter(s => !editingIds.has(s.id))

  // Delete removed seasons
  for (const season of deletedSeasons) {
    await $fetch(`/api/calendar/seasons/${season.id}`, {
      method: 'DELETE',
    })
  }

  // Update/create seasons
  for (const [i, season] of editingSeasons.value.entries()) {
    if (season.id > 0) {
      // Update existing
      await $fetch(`/api/calendar/seasons/${season.id}`, {
        method: 'PATCH',
        body: {
          name: season.name,
          startMonth: season.start_month,
          startDay: season.start_day,
          backgroundImage: season.background_image,
          weatherType: season.weather_type,
          sortOrder: i,
        },
      })
    }
    else {
      // Create new
      await $fetch('/api/calendar/seasons', {
        method: 'POST',
        body: {
          campaignId,
          name: season.name,
          startMonth: season.start_month,
          startDay: season.start_day,
          backgroundImage: season.background_image,
          weatherType: season.weather_type,
          sortOrder: i,
        },
      })
    }
  }
}

// Handle calendar reset - reload everything
async function handleCalendarReset() {
  // Reset to defaults
  calendarConfig.value = {
    config: {
      current_year: 1,
      current_month: 1,
      current_day: 1,
      era_name: '',
      leap_year_interval: 0,
      leap_year_month: 1,
      leap_year_extra_days: 1,
    },
    months: [],
    weekdays: [],
    moons: [],
  }
  viewYear.value = 1
  viewMonth.value = 1
  events.value = []
  sessions.value = []
  seasons.value = []
  weather.value.clear()
}

// Load functions
async function loadConfig() {
  if (!campaignStore.activeCampaignId) return
  try {
    const data = await $fetch<CalendarConfig>('/api/calendar/config', {
      query: { campaignId: campaignStore.activeCampaignId },
    })
    calendarConfig.value = data
    viewYear.value = data.config.current_year
    viewMonth.value = data.config.current_month
    // Note: settingsForm is populated in openSettingsDialog() with deep copies
    // to avoid direct mutation when user edits but cancels
  }
  catch (error) {
    console.error('Failed to load calendar config:', error)
  }
}

async function loadEvents() {
  if (!campaignStore.activeCampaignId) return
  try {
    const data = await $fetch<CalendarEvent[]>('/api/calendar/events', {
      query: {
        campaignId: campaignStore.activeCampaignId,
        year: viewYear.value,
      },
    })
    events.value = data
  }
  catch (error) {
    console.error('Failed to load events:', error)
  }
}

async function loadSessions() {
  if (!campaignStore.activeCampaignId) return
  try {
    const data = await $fetch<CalendarSession[]>('/api/calendar/sessions', {
      query: { campaignId: campaignStore.activeCampaignId },
    })
    sessions.value = data
  }
  catch (error) {
    console.error('Failed to load sessions:', error)
  }
}

async function loadSeasons() {
  if (!campaignStore.activeCampaignId) return
  try {
    const data = await $fetch<CalendarSeason[]>('/api/calendar/seasons', {
      query: { campaignId: campaignStore.activeCampaignId },
    })
    seasons.value = data
  }
  catch (error) {
    console.error('Failed to load seasons:', error)
  }
}

async function loadWeather() {
  if (!campaignStore.activeCampaignId) return
  try {
    const data = await $fetch<CalendarWeather[]>('/api/calendar/weather', {
      query: {
        campaignId: campaignStore.activeCampaignId,
        year: viewYear.value,
        month: viewMonth.value,
        // Show the currently-viewed zone's weather (null → global rows).
        zoneId: activeClimateZoneId.value ?? '',
      },
    })
    // Convert to map for efficient lookup (one row per day for this zone)
    weather.value = new Map(data.map(w => [w.day, w]))
  }
  catch (error) {
    console.error('Failed to load weather:', error)
  }
}

const { look } = useCustomize()

// Get weather for a specific day
function getWeatherForDay(day: number): CalendarWeather | undefined {
  return weather.value.get(day)
}

// Open weather edit dialog for a specific day
function openWeatherDialog(day: number) {
  weatherDialogDay.value = day
  showWeatherDialog.value = true
}

// Handle weather saved from dialog
function onWeatherSaved(savedWeather: CalendarWeather) {
  weather.value.set(savedWeather.day, savedWeather)
}

// Handle weather cleared from dialog
function onWeatherCleared() {
  if (weatherDialogDay.value) {
    weather.value.delete(weatherDialogDay.value)
  }
}

// Generate weather for the current month
function generateWeatherForMonth() {
  if (!campaignStore.activeCampaignId) return

  // Check if weather already exists - show confirmation
  if (currentMonthHasWeather.value) {
    showWeatherOverwriteDialog.value = true
    return
  }

  // No existing weather - generate directly
  doGenerateWeather(false)
}

// Confirm overwrite and generate
function confirmWeatherOverwrite() {
  showWeatherOverwriteDialog.value = false
  doGenerateWeather(true)
}

// Actually generate weather
async function doGenerateWeather(overwrite: boolean) {
  if (!campaignStore.activeCampaignId) return

  generatingWeather.value = true
  try {
    const result = await $fetch<{ generated: number, weather: CalendarWeather[] }>('/api/calendar/weather/generate', {
      method: 'POST',
      body: {
        campaignId: campaignStore.activeCampaignId,
        year: viewYear.value,
        month: viewMonth.value,
        overwrite,
        // Only generate for the viewed zone (null → global) so other zones stay untouched
        zoneId: activeClimateZoneId.value,
      },
    })
    await loadWeather()
    if (result.generated > 0) {
      snackbarStore.success(t('calendar.weather.generated', { count: result.generated }))
    }
  }
  catch (error) {
    console.error('Failed to generate weather:', error)
    snackbarStore.error(String(error))
  }
  finally {
    generatingWeather.value = false
  }
}

// The party bar moved the day or changed the weather: show it here too
const party = usePartyStore()
watch(() => [party.now?.date?.day, party.now?.date?.month, party.now?.date?.year, party.now?.weather?.type, party.now?.weather?.temperature].join('|'), async (_new, old) => {
  if (old === '||||') return // the first load, not a change
  await loadConfig()
  await loadWeather()
})

onMounted(async () => {
  await loadConfig()
  // Resolve the viewed zone first so the initial weather load fetches the
  // right zone's rows (not the global slice).
  await loadClimateZonesForSwitch()
  await Promise.all([
    loadEvents(),
    loadSessions(),
    story.load(campaignStore.activeCampaignIdNumber),
    loadSeasons(),
    loadWeather(),
  ])
})
</script>

<style scoped>
/* Season background image container */
.calendar-card {
  position: relative;
  overflow: hidden;
}

.season-background {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 300px;
  height: 300px;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: bottom right;
  opacity: 0.15;
  pointer-events: none;
  z-index: 0;
  transition: opacity 0.5s ease, background-image 0.5s ease;
}

/* Ensure content stays above background */
.calendar-card :deep(.v-card-title),
.calendar-card :deep(.v-card-text) {
  position: relative;
  z-index: 1;
}

.cal-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.cal-month {
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1;
}
.cal-nav {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: 8px;
}
.cal-nav--small {
  width: 22px;
  height: 22px;
}
.cal-nav:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.cal-year {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-right: 8px;
  font-size: 0.875rem;
  opacity: 0.75;
}
/* Month or year, as one switch */
.cal-year--open h1 {
  font-size: 1.375rem;
  font-weight: 700;
  line-height: 1;
}
.cal-year--open {
  opacity: 1;
  gap: 6px;
}
.cal-views {
  display: inline-flex;
  height: 30px;
  overflow: hidden;
  border-radius: 15px;
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.cal-views button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  font-size: 0.8125rem;
  font-weight: 600;
  opacity: 0.75;
}
.cal-views button:hover {
  opacity: 1;
}
.cal-views button[aria-pressed='true'] {
  opacity: 1;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.cal-today {
  display: inline-flex;
  align-items: center;
  height: 30px;
  overflow: hidden;
  border-radius: 15px;
  font-size: 0.8125rem;
  font-weight: 700;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.14);
}
.cal-today button {
  height: 100%;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 6px 0 12px;
}
.cal-today .cal-today__next {
  padding: 0 8px 0 4px;
}
.cal-today button:hover {
  background: rgba(var(--v-theme-primary), 0.16);
}
.cal-moon {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.cal-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 15px;
  font-size: 0.8125rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.75);
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.cal-toggle:hover {
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.cal-toggle--on {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.14);
}
.calendar-grid {
  display: grid;
  /* the columns are set in the template: one per weekday */
  gap: 3px;
}
.calendar-header {
  padding: 2px 6px 4px;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.6);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.calendar-day {
  /* room for three lines, so days keep the same height */
  min-height: 92px;
  min-width: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.035);
  cursor: pointer;
}
.calendar-day:hover {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.calendar-day.empty {
  background: transparent;
  cursor: default;
}
.calendar-day.is-today {
  background: rgba(var(--v-theme-primary), 0.12);
}
.calendar-day.is-selected {
  box-shadow: inset 0 0 0 2px rgb(var(--v-theme-primary));
}
.day-number {
  min-width: 20px;
  padding: 0 4px;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 18px;
  text-align: center;
  border-radius: 9px;
}
.is-today .day-number {
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.day-line {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  height: 20px;
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 0.6875rem;
  font-weight: 600;
  text-align: left;
  color: var(--ev);
  background: color-mix(in srgb, var(--ev) 14%, transparent);
}
.day-line > span {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: rgb(var(--v-theme-on-surface));
}
.day-line:hover,
.day-line--open {
  background: color-mix(in srgb, var(--ev) 32%, transparent);
}
.day-season {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 20px;
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 0.6875rem;
  font-weight: 700;
  color: var(--ev);
}
.day-season > span {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.day-line--on {
  opacity: 0.65;
}
.day-more {
  padding-left: 5px;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 14px;
  opacity: 0.65;
}
.cal-card {
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
}
.day-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
}
.day-panel__head,
.day-panel__row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.day-panel__n {
  font-size: 2.25rem;
  font-weight: 800;
  line-height: 1;
  color: rgb(var(--v-theme-primary));
}
.day-panel__date {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}
.day-panel small {
  font-size: 0.75rem;
  opacity: 0.7;
}
.day-session {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  text-align: left;
  background: color-mix(in srgb, var(--ev) 12%, transparent);
}
.day-session:hover {
  background: color-mix(in srgb, var(--ev) 22%, transparent);
}
.day-session__n {
  font-weight: 800;
  color: var(--ev);
}
.day-session__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  font-size: 0.875rem;
}
</style>

<style>
/* The peek you get by resting on a line in the month */
.cal-peek.v-overlay__content {
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.8125rem;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.16);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
}
.cal-peek p {
  margin: 4px 0 0;
  opacity: 0.85;
}
</style>
