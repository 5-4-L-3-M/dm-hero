<template>
  <v-dialog v-model="dialogVisible" max-width="450">
    <v-card>
      <v-card-title class="d-flex align-center ga-2">
        {{ $t('calendar.weather.editWeather') }}
      </v-card-title>
      <v-card-subtitle>
        {{ day }}. {{ monthName }} {{ year }}
      </v-card-subtitle>

      <v-card-text class="pt-4">
        <SharedSkyRow :skies="kinds" :picked="form.weatherType" class="mb-5" @pick="key => form.weatherType = key" />

        <!-- Temperature -->
        <v-text-field
          v-model.number="form.temperature"
          :label="$t('calendar.weather.temperature')"
          type="number"
          :suffix="tempUnit"
          variant="outlined"
          class="mb-3"
        />

        <!-- Notes -->
        <v-textarea
          v-model="form.notes"
          :label="$t('calendar.weather.notes')"
          variant="outlined"
          rows="2"
          auto-grow
        />
      </v-card-text>

      <v-card-actions>
        <v-btn
          v-if="hasExistingWeather"
          color="error"
          variant="text"
          :loading="deleting"
          @click="clearWeather"
        >
          {{ $t('calendar.weather.clearWeather') }}
        </v-btn>
        <v-spacer />
        <v-btn variant="text" @click="dialogVisible = false">
          {{ $t('common.cancel') }}
        </v-btn>
        <v-btn color="primary" :loading="saving" @click="save">
          {{ $t('common.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
interface WeatherData {
  id: number
  campaign_id: number
  year: number
  month: number
  day: number
  weather_type: string
  temperature: number | null
  notes: string | null
}

const { t } = useI18n()

const props = defineProps<{
  show: boolean
  campaignId: number | string
  /** Currently-viewed climate zone; null = global weather. */
  zoneId?: number | null
  year: number
  month: number
  day: number
  monthName: string
  weather?: WeatherData | null
}>()

const emit = defineEmits<{
  'update:show': [boolean]
  'saved': [WeatherData]
  'cleared': []
}>()

const dialogVisible = computed({
  get: () => props.show,
  set: val => emit('update:show', val),
})

const saving = ref(false)
const deleting = ref(false)

const form = ref({
  weatherType: 'sunny',
  temperature: null as number | null,
  notes: '',
})

// Temperatures are stored in °C and shown/typed in the chosen unit (°F by default).
// If the user leaves the shown value alone, the stored °C is sent back unchanged
// so opening + saving never drifts the value through rounding.
const { tempUnit, tempToDisplay, tempFromDisplay } = useUnits()
let loadedCelsius: number | null = null
let loadedDisplay: number | null = null

const { look, offered } = useCustomize()
// Weather that was hidden since still shows on the day that has it
const kinds = computed(() => {
  const list = offered('weather')
  return list.some(l => l.key === form.value.weatherType) ? list : [...list, look('weather', form.value.weatherType)]
})

const hasExistingWeather = computed(() => !!props.weather?.id)

// Watch for dialog open to populate form
watch(
  () => props.show,
  (show) => {
    if (show) {
      if (props.weather) {
        loadedCelsius = props.weather.temperature
        loadedDisplay = tempToDisplay(loadedCelsius)
        form.value = {
          weatherType: props.weather.weather_type,
          temperature: loadedDisplay,
          notes: props.weather.notes || '',
        }
      }
      else {
        // Default for new weather
        loadedCelsius = 20
        loadedDisplay = tempToDisplay(loadedCelsius)
        form.value = {
          weatherType: 'sunny',
          temperature: loadedDisplay,
          notes: '',
        }
      }
    }
  },
  { immediate: true },
)

async function save() {
  saving.value = true
  try {
    const result = await $fetch<WeatherData>('/api/calendar/weather', {
      method: 'POST',
      body: {
        campaignId: props.campaignId,
        zoneId: props.zoneId ?? null,
        year: props.year,
        month: props.month,
        day: props.day,
        weatherType: form.value.weatherType,
        temperature: form.value.temperature === loadedDisplay
          ? loadedCelsius
          : tempFromDisplay(form.value.temperature),
        notes: form.value.notes || null,
      },
    })
    emit('saved', result)
    dialogVisible.value = false
  }
  catch (error) {
    console.error('Failed to save weather:', error)
  }
  finally {
    saving.value = false
  }
}

async function clearWeather() {
  if (!props.weather?.id) return

  deleting.value = true
  try {
    await $fetch(`/api/calendar/weather/${props.weather.id}`, {
      method: 'DELETE',
    })
    emit('cleared')
    dialogVisible.value = false
  }
  catch (error) {
    console.error('Failed to clear weather:', error)
  }
  finally {
    deleting.value = false
  }
}
</script>
