<template>
  <!-- Where and when it is: place, day, time of day, weather. Each is one click to open, one to pick. -->
  <div v-if="now?.date || (place && now)" class="now">
    <PlayersPlacePicker v-if="place" />

    <div v-if="now.date && !noDay" class="now__tile now__tile--day" :style="{ '--tile': tone('#c9705a') }">
      <button type="button" class="bare now__step" :aria-label="$t('party.dayBack')" @click="change({ days: -1 })"><v-icon size="18">mdi-chevron-left</v-icon><v-tooltip activator="parent" location="bottom">{{ $t('party.dayBack') }}</v-tooltip></button>
      <NuxtLink to="/calendar" class="now__date">
        <!-- A page of the calendar with today's number on it -->
        <svg viewBox="0 0 30 26" width="29" height="25" aria-hidden="true">
          <rect x="1.5" y="3.5" width="27" height="21" rx="4" class="page" />
          <path d="M1.5 9.5 V7.5 a4 4 0 0 1 4 -4 H24.5 a4 4 0 0 1 4 4 V9.5 Z" class="page__top" />
          <path d="M9 1.5 V5 M21 1.5 V5" class="page__ring" />
          <text x="15" y="21" class="page__day">{{ now.date.day }}</text>
        </svg>
        {{ now.date.month }}
        <v-tooltip activator="parent" location="bottom">{{ [now.date.weekday, `${now.date.day} ${now.date.month} ${now.date.year}`, now.date.era].filter(Boolean).join(', ') }}</v-tooltip>
      </NuxtLink>
      <button type="button" class="bare now__step" :aria-label="$t('party.dayNext')" @click="change({ days: 1 })"><v-icon size="18">mdi-chevron-right</v-icon><v-tooltip activator="parent" location="bottom">{{ $t('party.dayNext') }}</v-tooltip></button>
    </div>

    <NuxtLink v-if="now.season" to="/calendar" class="now__tile now__tile--season" :style="{ '--tile': tone(now.season.color) }">
      <v-icon size="20" :color="tone(now.season.color)">{{ now.season.icon }}</v-icon>
      <span>{{ now.season.name }}</span>
      <v-tooltip activator="parent" location="bottom">{{ seasonName }}</v-tooltip>
    </NuxtLink>

    <v-menu v-if="now.date" location="bottom end">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare now__tile" :style="{ '--tile': time ? tone(time.color) : 'transparent' }" :class="{ 'now__tile--empty': !time }">
          <SharedSky v-if="time" :sky="time.sky" :color="time.color" :width="32" lit />
          <v-icon v-else size="20">mdi-clock-outline</v-icon>
          <span>{{ time ? time.label : $t('party.setTime') }}</span>
        </button>
      </template>
      <v-card border elevation="8" class="px-3 pb-3 now__card now__card--times">
        <SharedSkyRow :skies="offered('times')" :picked="now.time" @pick="key => change({ time: now?.time === key ? null : key })" />
      </v-card>
    </v-menu>

    <v-menu v-if="now.date" v-model="weatherOpen" location="bottom end" :close-on-content-click="false">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare now__tile" :style="{ '--tile': weather ? tone(weather.color) : 'transparent' }" :class="{ 'now__tile--empty': !weather }">
          <SharedSky v-if="weather" :sky="weather.sky" :color="weather.color" :width="32" lit />
          <v-icon v-else size="20">mdi-weather-cloudy-clock</v-icon>
          <span>{{ weather ? weather.label : $t('party.setWeather') }}</span>
          <strong v-if="now.weather?.temperature != null">{{ formatTemp(now.weather.temperature) }}</strong>
        </button>
      </template>
      <v-card border elevation="8" class="px-3 pb-3 now__card">
        <SharedSkyRow :skies="offered('weather')" :picked="weather?.key" @pick="pickWeather" />
        <v-text-field
          v-if="weather"
          :model-value="tempToDisplay(now.weather?.temperature)"
          type="number"
          :label="$t('calendar.weather.temperature')"
          prepend-inner-icon="mdi-thermometer"
          density="compact"
          variant="outlined"
          hide-details
          class="mt-4"
          @change="setTemp(($event.target as HTMLInputElement).value)"
          @keydown.enter="weatherOpen = false"
        />
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** The day is already shown beside it */
  noDay?: boolean
  /** Also where the party is */
  place?: boolean
}>()
const party = usePartyStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const { formatTemp, tempToDisplay, tempFromDisplay } = useUnits()
const now = computed(() => party.now)
const { look, offered } = useCustomize()
const time = computed(() => (now.value?.time ? look('times', now.value.time) : null))
const weather = computed(() => (now.value?.weather ? look('weather', now.value.weather.type) : null))
const weatherOpen = ref(false)
const seasonName = computed(() => {
  const s = now.value?.season
  return s?.plain ? `${s.name} (${t(`calendar.seasonBackgrounds.${s.plain.toLowerCase()}`)})` : s?.name
})

// Each keeps its own colour, in the tone of the theme
const tone = useThemeTone()

async function change(patch: Parameters<typeof party.changeNow>[0]) {
  if (!await party.changeNow(patch)) snackbar.error(t('party.saveFailed'))
}
async function pickWeather(type: string) {
  weatherOpen.value = false
  await change({ weather: { type } })
}
async function setTemp(value: string) {
  if (weather.value) await change({ weather: { type: weather.value.key, temperature: tempFromDisplay(value) } })
}
</script>

<style scoped>
.now {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.now__date {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: inherit;
  text-decoration: none;
}
.now__step {
  height: 100%;
  border-radius: 6px;
  opacity: 0.6;
  cursor: pointer;
}
.now__step:hover,
.now__step:focus-visible {
  opacity: 1;
}
.page {
  fill: #fbf6ea;
  stroke: var(--tile);
  stroke-width: 1.6;
}
.page__top {
  fill: var(--tile);
}
.page__ring {
  fill: none;
  stroke: rgb(var(--v-theme-on-surface));
  stroke-width: 1.8;
  stroke-linecap: round;
}
.page__day {
  font-size: 11.5px;
  font-weight: 800;
  text-anchor: middle;
  fill: #2b2620;
}
.now__tile {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px 0 5px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  background: color-mix(in srgb, var(--tile) 26%, transparent);
  border: 1px solid color-mix(in srgb, var(--tile) 70%, transparent);
}
.now__tile--season {
  color: inherit;
  text-decoration: none;
}
.now__tile--day {
  gap: 1px;
  padding: 0 2px;
  cursor: default;
}
.now__tile--empty {
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.35);
  font-weight: 400;
}
.now__tile:hover {
  background: color-mix(in srgb, var(--tile) 42%, transparent);
}
.now__card {
  overflow: visible !important; /* names stick out past the edge */
  max-width: 420px;
}
.now__card--times {
  max-width: 265px;
}
.now__tile:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}
</style>
