<template>
  <!-- The whole year in its seasons. The one it is now is lit, and a pin marks today -->
  <div class="year">
    <button
      v-for="b in bands"
      :key="b.from"
      type="button"
      class="bare year__band"
      :class="{ 'year__band--now': b.now }"
      :style="{ 'flexGrow': b.days, '--season': tone(b.look.color) }"
      :aria-current="b.now || undefined"
      :aria-label="b.hint"
      @click="emit('go', b.month)"
    >
      <v-icon :size="b.now ? 24 : 18">{{ b.look.icon }}</v-icon>
      <span v-if="b.share > 0.1" class="year__name">{{ b.season.name }}<small v-if="b.now && b.plain">{{ b.plain }}</small></span>
      <v-tooltip activator="parent" location="bottom">{{ b.hint }}</v-tooltip>
    </button>
    <span v-if="view" class="year__month" :style="{ left: `${view.left}%`, width: `${view.width}%` }" />
    <span v-if="todayAt !== null" class="year__today" :style="{ left: `${todayAt}%` }" />
  </div>
</template>

<script setup lang="ts">
import type { CalendarSeason } from '~~/types/calendar'
import { dayOfYear, plainSeason, seasonBands, seasonLook, seasonOn } from '~~/types/seasons'

const props = defineProps<{
  seasons: CalendarSeason[]
  months: string[]
  /** How long each month of the year in view is */
  monthDays: number[]
  /** null when another year is in view */
  today: { current_month: number, current_day: number } | null
  viewMonth: number | null
}>()
const emit = defineEmits<{ go: [month: number] }>()
const { t } = useI18n()
const tone = useThemeTone()

const total = computed(() => Math.max(1, props.monthDays.reduce((s, d) => s + d, 0)))
const bands = computed(() => {
  const all = seasonBands(props.seasons, props.monthDays)
  const now = props.today && seasonOn(props.seasons, props.today.current_month, props.today.current_day)
  return all.map((b, i) => {
    // The part before the first start goes on from last year, so it opens at the first month
    const month = i === 0 && b.from === 0 ? 1 : b.season.start_month
    const next = all[i + 1]?.season ?? all.find(o => o.season !== b.season)?.season
    const plain = plainSeason(b.season.name, t(`calendar.seasonBackgrounds.${b.season.weather_type}`))
    const name = plain ? `${b.season.name} (${plain})` : b.season.name
    const hint = next ? t('calendar.seasonUntil', { name, date: `${next.start_day} ${props.months[next.start_month - 1] ?? ''}` }) : name
    return { ...b, month, plain, hint, look: seasonLook(b.season), now: b.season === now, share: b.days / total.value }
  })
})
const todayAt = computed(() => props.today && ((dayOfYear(props.monthDays, props.today.current_month, props.today.current_day) + 0.5) / total.value) * 100)
const view = computed(() => props.viewMonth && ({
  left: (dayOfYear(props.monthDays, props.viewMonth, 1) / total.value) * 100,
  width: ((props.monthDays[props.viewMonth - 1] ?? 0) / total.value) * 100,
}))
</script>

<style scoped>
.year {
  position: relative;
  display: flex;
  height: 44px;
  margin-top: 8px;
}
.year__band {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  overflow: hidden;
  font-size: 0.875rem;
  font-weight: 600;
  color: color-mix(in srgb, var(--season) 70%, rgb(var(--v-theme-on-surface)));
  background: color-mix(in srgb, var(--season) 16%, transparent);
}
.year__band:first-child {
  border-radius: 12px 0 0 12px;
}
.year__band:nth-last-of-type(1) {
  border-radius: 0 12px 12px 0;
}
.year__band:hover {
  background: color-mix(in srgb, var(--season) 30%, transparent);
}
.year__band--now,
.year__band--now:hover {
  font-size: 1.125rem;
  font-weight: 800;
  color: #1d1a14;
  background: var(--season);
}
.year__name {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.year__name small {
  margin-left: 8px;
  font-size: 0.875rem;
  font-weight: 600;
}
/* The month in view, as a line under the bar */
.year__month {
  position: absolute;
  bottom: -5px;
  height: 3px;
  border-radius: 2px;
  background: rgba(var(--v-theme-on-surface), 0.45);
}
.year__today {
  position: absolute;
  top: -7px;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  border-radius: 50% 50% 50% 0;
  transform: rotate(-45deg);
  background: rgb(var(--v-theme-on-surface));
  box-shadow: 0 0 0 2px rgb(var(--v-theme-background));
  pointer-events: none;
}
</style>
