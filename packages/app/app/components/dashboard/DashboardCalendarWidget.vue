<template>
  <v-card
    class="dashboard-card dashboard-calendar h-100"
    variant="outlined"
    :to="hasCalendar ? '/calendar' : undefined"
    :hover="hasCalendar"
  >
    <v-card-text class="pa-4">
      <div class="d-flex align-center justify-space-between mb-3">
        <div class="d-flex align-center">
          <v-icon icon="mdi-calendar" color="primary" size="24" class="mr-2" />
          <span class="text-title-medium font-weight-medium">{{ $t('dashboard.calendar.title') }}</span>
        </div>
        <v-icon v-if="hasCalendar" icon="mdi-chevron-right" size="20" class="text-medium-emphasis" />
      </div>

      <div v-if="loading" class="text-center py-4">
        <v-progress-circular indeterminate size="24" color="primary" />
      </div>

      <div v-else-if="hasCalendar">
        <!-- Current Date -->
        <div class="current-date d-flex align-center ga-3 pa-3 rounded-lg mb-3">
          <div class="date-day text-headline-large font-weight-bold text-primary text-center">{{ currentDay }}.</div>
          <div class="flex-grow-1 current-date__text">
            <div class="text-title-medium font-weight-medium">{{ currentMonthName }}</div>
            <div class="text-body-small text-medium-emphasis">{{ currentMonth }}. {{ $t('dashboard.calendar.month') }}, {{ $t('dashboard.calendar.year') }} {{ currentYear }}</div>
            <div v-if="eraName" class="text-body-small text-medium-emphasis font-italic">{{ eraName }}</div>
          </div>
        </div>

        <!-- Days since first session -->
        <div v-if="daysSinceFirstSession !== null" class="dashboard-info-box d-flex align-center py-1 px-3 rounded mb-2">
          <v-icon icon="mdi-flag-checkered" size="16" class="mr-1" />
          <span class="text-body-medium">
            {{ $t('dashboard.calendar.daysSinceStart', { days: daysSinceFirstSession }) }}
          </span>
        </div>

        <!-- Weather (if available) -->
        <div v-if="weather" class="dashboard-info-box d-flex align-center py-2 px-3 rounded">
          <SharedSky v-if="sky" :sky="sky.sky" :color="sky.color" :width="40" lit class="mr-2" />
          <span class="text-body-medium">{{ sky?.label }}</span>
          <span v-if="weather.temperature != null" class="text-body-medium ml-2">
            {{ formatTemp(weather.temperature) }}
          </span>
        </div>
      </div>

      <div v-else class="d-flex flex-column align-center text-center py-4">
        <v-icon icon="mdi-calendar-plus" size="32" class="text-medium-emphasis mb-2" />
        <p class="text-body-medium text-medium-emphasis mb-2">
          {{ $t('dashboard.calendar.notConfigured') }}
        </p>
        <v-btn size="small" color="primary" variant="tonal" to="/calendar">
          {{ $t('dashboard.calendar.setup') }}
        </v-btn>
      </div>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
interface CalendarData {
  currentDay: number
  currentMonth: number
  currentMonthName: string
  currentYear: number
  eraName: string
}

interface WeatherData {
  weatherType: string
  temperature?: number
}

const props = defineProps<{
  calendar: CalendarData | null
  weather: WeatherData | null
  loading: boolean
  daysSinceFirstSession: number | null
}>()

const { formatTemp } = useUnits()

const hasCalendar = computed(() => !!props.calendar)
const currentDay = computed(() => props.calendar?.currentDay || 1)
const currentMonth = computed(() => props.calendar?.currentMonth || 1)
const currentMonthName = computed(() => props.calendar?.currentMonthName || '')
const currentYear = computed(() => props.calendar?.currentYear || 1)
const eraName = computed(() => props.calendar?.eraName || '')

const { look } = useCustomize()
const sky = computed(() => (props.weather ? look('weather', props.weather.weatherType) : null))
</script>

<style scoped>
.current-date {
  background: rgba(var(--v-theme-primary), 0.1);
}

.date-day {
  min-width: 40px;
  flex-shrink: 0;
  line-height: 1;
}

/* Narrow card: day number above the month instead of squeezing beside it */
.dashboard-calendar {
  container-type: inline-size;
}
@container (max-width: 260px) {
  .current-date {
    flex-direction: column;
    align-items: flex-start !important;
    gap: 2px !important;
  }
}
</style>
