<template>
  <!-- Every month with its days in the color of their season. Rest on a day to read it, click to open it -->
  <div ref="root" class="months" @mouseleave="over = null">
    <section v-for="m in months" :key="m.month" class="month">
      <button type="button" class="bare month__name" @click="emit('month', m.month)">{{ m.name }}</button>
      <div class="month__days" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
        <button
          v-for="d in m.days"
          :key="d.day"
          type="button"
          class="bare day"
          :class="{ 'day--today': d.today, 'day--picked': picked?.month === m.month && picked.day === d.day }"
          :style="{ '--season': color(d), 'gridColumnStart': d.day === 1 ? m.offset + 1 : undefined }"
          :aria-label="`${d.day} ${m.name}`"
          :aria-current="d.today ? 'date' : undefined"
          @mouseenter="show(m, d, $event)"
          @focus="show(m, d, $event)"
          @blur="over = null"
          @click="emit('day', m.month, d.day)"
        >
          <span>{{ d.day }}</span>
          <span class="day__marks">
            <v-icon v-for="mark in marks(d).slice(0, 2)" :key="mark.key" size="12" :style="{ color: d.today ? undefined : tone(mark.color) }">{{ mark.icon }}</v-icon>
          </span>
        </button>
      </div>
    </section>

    <!-- One peek for all days -->
    <v-tooltip v-if="over" :key="over.key" :target="over.at" :model-value="true" location="top" content-class="cal-peek" max-width="300">
      <b>{{ over.day.weekday }}, {{ over.day.day }} {{ over.month.name }}</b>
      <div v-if="over.day.begins && over.day.season" class="peek-line"><v-icon size="15" :color="color(over.day)">{{ seasonLook(over.day.season).icon }}</v-icon>{{ $t('calendar.seasonBegins', { name: over.day.season.name }) }}</div>
      <div v-for="moon in over.day.moons" :key="moon.name" class="peek-line"><v-icon size="15" :color="tone(moon.color)">mdi-moon-full</v-icon>{{ $t('calendar.fullMoon', { name: moon.name }) }}</div>
      <div v-for="s in over.day.sessions" :key="`s${s.id}`" class="peek-line"><v-icon size="15" :color="tone(SESSION_COLOR)">mdi-book-open-page-variant</v-icon>#{{ s.session_number }} {{ s.title }}</div>
      <div v-for="e in over.day.events.slice(0, 6)" :key="e.id" class="peek-line"><v-icon size="15" :color="tone(eventLook(e).color)">{{ eventLook(e).icon }}</v-icon>{{ e.title }}</div>
      <div v-if="over.day.events.length > 6" class="peek-line">+{{ over.day.events.length - 6 }}</div>
    </v-tooltip>
  </div>
</template>

<script setup lang="ts">
import { seasonLook } from '~~/types/seasons'
import { SESSION_COLOR, eventLook } from '~/utils/calendarEvents'
import type { YearDay, YearMonth } from '~/utils/calendarYear'

const props = defineProps<{
  months: YearMonth[]
  /** Days in a week */
  columns: number
  picked: { month: number, day: number } | null
}>()
const emit = defineEmits<{ month: [month: number], day: [month: number, day: number] }>()
const tone = useThemeTone()

const color = (d: YearDay) => (d.season ? tone(seasonLook(d.season).color) : 'rgb(var(--v-theme-on-surface))')

/** What a day has, one symbol per kind, the rarest first */
function marks(d: YearDay) {
  const out: { key: string, icon: string, color: string }[] = []
  const add = (icon: string, c: string) => {
    if (!out.some(m => m.icon === icon)) out.push({ key: icon, icon, color: c })
  }
  if (d.begins && d.season) add(seasonLook(d.season).icon, seasonLook(d.season).color)
  if (d.sessions.length) add('mdi-book-open-page-variant', SESSION_COLOR)
  for (const e of d.events) add(eventLook(e).icon, eventLook(e).color)
  for (const m of d.moons) add('mdi-moon-full', m.color)
  return out
}

// The side tab makes the year narrower and the months move: keep the picked day in sight
const root = useTemplateRef('root')
watch(() => props.picked, async (day) => {
  if (!day) return
  over.value = null
  await nextTick()
  setTimeout(() => root.value?.querySelector('.day--picked')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 350)
})

const over = shallowRef<{ key: string, month: YearMonth, day: YearDay, at: HTMLElement } | null>(null)
function show(month: YearMonth, day: YearDay, e: Event) {
  over.value = { key: `${month.month}-${day.day}`, month, day, at: e.currentTarget as HTMLElement }
}
</script>

<style scoped>
.months {
  display: grid;
  /* Four months in a row at most, so a year stays 4 x 3 */
  grid-template-columns: repeat(auto-fill, minmax(max(220px, (100% - 54px) / 4), 1fr));
  gap: 14px 18px;
}
.month {
  min-width: 0;
}
.month__name {
  padding: 2px 6px;
  margin-bottom: 4px;
  border-radius: 6px;
  font-size: 1rem;
  font-weight: 700;
}
.month__name:hover {
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.12);
}
.month__days {
  display: grid;
  gap: 2px;
}
.day {
  height: 38px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 3px;
  overflow: hidden;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 600;
  line-height: 16px;
  background: color-mix(in srgb, var(--season) 24%, transparent);
}
.day:hover {
  background: color-mix(in srgb, var(--season) 45%, transparent);
}
.day__marks {
  display: flex;
  gap: 1px;
  height: 14px;
  align-items: center;
}
.day--today,
.day--today:hover {
  font-weight: 800;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
}
.day--picked {
  box-shadow: inset 0 0 0 2px rgb(var(--v-theme-primary));
}
.peek-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}
</style>
