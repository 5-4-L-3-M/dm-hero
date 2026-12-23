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

    <v-menu v-model="weatherOpen" location="bottom end" :close-on-content-click="false">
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
defineProps<{ /** The day is already shown beside it */ noDay?: boolean }>()
const party = usePartyStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const { formatTemp, tempToDisplay, tempFromDisplay } = useUnits()
const now = computed(() => party.now)
const { look, offered } = useCustomize()
const time = computed(() => (now.value?.time ? look('times', now.value.time) : null))
const weather = computed(() => (now.value?.weather ? look('weather', now.value.weather.type) : null))
const weatherOpen = ref(false)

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
  padding: 0 10px 0 5px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  background: color-mix(in srgb, var(--tile) 26%, transparent);
  border: 1px solid color-mix(in srgb, var(--tile) 70%, transparent);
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
