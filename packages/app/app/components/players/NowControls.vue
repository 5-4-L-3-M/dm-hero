<template>
  <!-- When it is: day, time of day, weather. Each is one click to open, one to pick. -->
  <div v-if="now?.date" class="now">
    <div v-if="!noDay" class="now__day">
      <v-btn icon="mdi-chevron-left" size="x-small" variant="text" :aria-label="$t('party.dayBack')" @click="change({ days: -1 })" />
      <NuxtLink to="/calendar" class="now__date">{{ now.date.day }} {{ now.date.month }}</NuxtLink>
      <v-btn icon="mdi-chevron-right" size="x-small" variant="text" :aria-label="$t('party.dayNext')" @click="change({ days: 1 })" />
    </div>

    <v-menu location="bottom end">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare now__tile" :style="{ '--tile': now.time ? tone(TIME_COLORS[now.time]) : 'transparent' }" :class="{ 'now__tile--empty': !now.time }">
          <v-icon size="20">{{ now.time ? TIME_ICONS[now.time] : 'mdi-clock-outline' }}</v-icon>
          <span>{{ now.time ? $t(`party.times.${now.time}`) : $t('party.setTime') }}</span>
        </button>
      </template>
      <v-card border elevation="8" class="pa-2 now__grid">
        <button v-for="time in TIMES_OF_DAY" :key="time" type="button" class="bare now__pick" :class="{ 'now__pick--on': now.time === time }" :style="{ '--tile': tone(TIME_COLORS[time]) }" @click="change({ time: now.time === time ? null : time })">
          <v-icon size="26">{{ TIME_ICONS[time] }}</v-icon>{{ $t(`party.times.${time}`) }}
        </button>
      </v-card>
    </v-menu>

    <v-menu v-model="weatherOpen" location="bottom end" :close-on-content-click="false">
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare now__tile" :style="{ '--tile': weatherType ? tone(WEATHER_COLORS[weatherType]) : 'transparent' }" :class="{ 'now__tile--empty': !weatherType }">
          <v-icon size="20">{{ weatherType ? WEATHER_ICONS[weatherType] : 'mdi-weather-cloudy-clock' }}</v-icon>
          <span>{{ weatherType ? $t(`calendar.weather.types.${weatherType}`) : $t('party.setWeather') }}</span>
          <strong v-if="now.weather?.temperature != null">{{ formatTemp(now.weather.temperature) }}</strong>
        </button>
      </template>
      <v-card border elevation="8" class="pa-2">
        <div class="now__grid now__grid--weather">
          <button v-for="w in WEATHER_TYPES" :key="w" type="button" class="bare now__pick" :class="{ 'now__pick--on': weatherType === w }" :style="{ '--tile': tone(WEATHER_COLORS[w]) }" @click="pickWeather(w)">
            <v-icon size="26">{{ WEATHER_ICONS[w] }}</v-icon>{{ $t(`calendar.weather.types.${w}`) }}
          </button>
        </div>
        <v-text-field
          v-if="weatherType"
          :model-value="tempToDisplay(now.weather?.temperature)"
          type="number"
          :label="$t('calendar.weather.temperature')"
          prepend-inner-icon="mdi-thermometer"
          density="compact"
          variant="outlined"
          hide-details
          class="mt-2"
          @change="setTemp(($event.target as HTMLInputElement).value)"
          @keydown.enter="weatherOpen = false"
        />
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { TIME_ICONS, TIMES_OF_DAY, type TimeOfDay } from '~~/types/time-of-day'
import { isWeatherType, WEATHER_ICONS, WEATHER_TYPES, type WeatherType } from '~~/types/weather'

defineProps<{ /** The day is already shown beside it */ noDay?: boolean }>()
const party = usePartyStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const { formatTemp, tempToDisplay, tempFromDisplay } = useUnits()
const now = computed(() => party.now)
const weatherType = computed(() => (isWeatherType(now.value?.weather?.type) ? now.value.weather.type : null))
const weatherOpen = ref(false)

// Each keeps its own colour, in the tone of the theme
const tone = useThemeTone()
const TIME_COLORS: Record<TimeOfDay, string> = { dawn: '#e79a7c', morning: '#e9b949', midday: '#f0c93a', afternoon: '#e8973f', dusk: '#9a6bb5', night: '#4a62a8' }
const WEATHER_COLORS: Record<WeatherType, string> = {
  sunny: '#f0c93a', partlyCloudy: '#8fb7d9', cloudy: '#8b98a5', rain: '#4f8fe0', heavyRain: '#3768b0', thunderstorm: '#7a5cc0',
  snow: '#9fd3e8', heavySnow: '#74b5d4', fog: '#9aa3a8', windy: '#4db6ac', hail: '#6d9fb8',
}

async function change(patch: Parameters<typeof party.changeNow>[0]) {
  if (!await party.changeNow(patch)) snackbar.error(t('party.saveFailed'))
}
async function pickWeather(type: WeatherType) {
  weatherOpen.value = false
  await change({ weather: { type } })
}
async function setTemp(value: string) {
  if (weatherType.value) await change({ weather: { type: weatherType.value, temperature: tempFromDisplay(value) } })
}
</script>

<style scoped>
.now {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.now__day {
  display: flex;
  align-items: center;
  white-space: nowrap;
}
.now__date {
  font-size: 13px;
  font-weight: 700;
  color: inherit;
  text-decoration: none;
}
.now__date:hover {
  text-decoration: underline;
}
.now__tile {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  background: color-mix(in srgb, var(--tile) 26%, transparent);
  border: 1px solid color-mix(in srgb, var(--tile) 70%, transparent);
}
.now__tile:not(.now__tile--empty) .v-icon,
.now__pick .v-icon {
  color: var(--tile);
}
.now__tile--empty {
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.35);
  font-weight: 400;
}
.now__tile:hover {
  background: color-mix(in srgb, var(--tile) 42%, transparent);
}
.now__grid {
  display: grid;
  grid-template-columns: repeat(3, 104px);
  gap: 6px;
}
.now__grid--weather {
  grid-template-columns: repeat(4, 104px);
}
.now__pick {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  border-radius: 8px;
  font-size: 12px;
  cursor: pointer;
  background: color-mix(in srgb, var(--tile) 20%, transparent);
  border: 2px solid transparent;
}
.now__pick:hover {
  background: color-mix(in srgb, var(--tile) 40%, transparent);
}
.now__pick--on {
  border-color: var(--tile);
}
.now__tile:focus-visible,
.now__pick:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}
</style>
