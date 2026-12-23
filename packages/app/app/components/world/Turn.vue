<template>
  <div class="turn">
    <!-- The five steps: any order, any can be left out -->
    <nav class="turn__steps">
      <button v-for="(s, i) in STEPS" :key="s.key" type="button" class="bare step" :class="{ 'step--on': step === s.key, 'step--done': done.includes(s.key) }" :style="{ '--step': s.color }" @click="step = s.key">
        <span class="step__dot"><v-icon size="20">{{ done.includes(s.key) ? 'mdi-check' : s.icon }}</v-icon></span>
        <span>{{ i + 1 }}. {{ $t(`bigWorld.turn.steps.${s.key}`) }}</span>
      </button>
    </nav>

    <section class="turn__body">
      <!-- 1. How long was it? -->
      <template v-if="step === 'time'">
        <h2>{{ $t('bigWorld.turn.howLong') }}</h2>
        <div class="d-flex flex-wrap align-center ga-2 mb-4">
          <v-btn v-for="n in [1, 2, 3, 7, 14, 30]" :key="n" variant="tonal" color="primary" size="large" :disabled="moving" @click="pass(n)">{{ $t('bigWorld.turn.days', { n }, n) }}</v-btn>
          <v-btn v-if="passed" variant="text" prepend-icon="mdi-undo" :disabled="moving" @click="pass(-passed)">{{ $t('bigWorld.turn.undoDays', { n: passed }, passed) }}</v-btn>
        </div>
        <PlayersNowControls />
        <v-btn class="mt-4" variant="text" :append-icon="coming ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="coming = !coming">{{ $t('bigWorld.turn.coming') }}</v-btn>
        <WorldTimeline v-if="coming" :key="passed" :campaign-id="campaignId" class="mt-2" />
      </template>

      <!-- 2. What does each faction do? -->
      <template v-else-if="step === 'factions'">
        <h2>{{ $t('bigWorld.turn.whatDoTheyDo') }}</h2>
        <div class="grid">
          <WorldTurnMove v-for="a in live" :key="a.id" :agenda="a" :pick="saved.picks[a.id]" @pick="pick(a, $event)" @undo="undo(a)" @moves="setMoves(a, $event)" />
        </div>
        <div v-if="!live.length" class="text-medium-emphasis">{{ $t('story.agenda.empty') }}</div>
        <div class="d-flex flex-wrap ga-2 mt-3">
          <v-btn v-if="live.some(a => !saved.picks[a.id])" variant="tonal" prepend-icon="mdi-dice-multiple" @click="rollRest">{{ $t('bigWorld.turn.roll') }}</v-btn>
          <v-btn variant="text" :append-icon="plans ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="togglePlans">{{ $t('bigWorld.turn.allPlans') }}</v-btn>
        </div>
        <FactionAgendaList v-if="plans" :campaign-id="campaignId" hide-title class="mt-2 narrow" />
      </template>

      <!-- 3. Clocks -->
      <template v-else-if="step === 'clocks'">
        <StoryClocks />
      </template>

      <!-- 4. Who heard what the party did? -->
      <template v-else-if="step === 'reputation'">
        <h2>{{ $t('bigWorld.turn.whoHeard') }}</h2>
        <div v-if="!deeds.length" class="text-medium-emphasis mb-3">{{ $t('bigWorld.turn.noDeeds') }}</div>
        <div class="grid">
          <article v-for="d in deeds" :key="d.id" class="deed">
            <div class="deed__title">{{ d.title }}</div>
            <div class="d-flex flex-wrap ga-2">
              <span v-for="w in witnesses(d)" :key="w.id" class="heard" :class="heardClass(d.id, w.id)">
                <button type="button" class="bare" :aria-label="$t('bigWorld.turn.worse', { name: w.name })" @click="hear(d, w, -3)"><v-icon size="18">mdi-thumb-down</v-icon></button>
                {{ w.name }}
                <button type="button" class="bare" :aria-label="$t('bigWorld.turn.better', { name: w.name })" @click="hear(d, w, 3)"><v-icon size="18">mdi-thumb-up</v-icon></button>
              </span>
              <v-btn size="small" variant="text" prepend-icon="mdi-plus" @click="more = d.title; moreOpen = true">{{ $t('bigWorld.turn.someoneElse') }}</v-btn>
            </div>
          </article>
        </div>
        <div class="d-flex flex-wrap ga-2 mt-3">
          <v-btn variant="tonal" prepend-icon="mdi-snowflake" :disabled="saved.cooled" @click="cool">{{ saved.cooled ? $t('bigWorld.turn.cooled') : $t('bigWorld.turn.cool') }}</v-btn>
          <v-btn variant="text" :append-icon="standing ? 'mdi-chevron-up' : 'mdi-chevron-down'" @click="standing = !standing">{{ $t('bigWorld.turn.standing') }}</v-btn>
        </div>
        <RepOverview v-if="standing" :campaign-id="campaignId" no-turn class="mt-3" />
      </template>

      <!-- 5. What gets talked about where the party is -->
      <template v-else>
        <h2>{{ $t('bigWorld.turn.talk', { place: place?.name ?? $t('bigWorld.turn.here') }) }}</h2>
        <div class="rumors">
          <div v-for="(r, i) in rumors" :key="r.key" class="rumor" :class="{ 'rumor--pinned': r.beat }">
            <v-icon size="20" color="#d19a2a">mdi-ear-hearing</v-icon>
            <v-textarea :model-value="r.text" auto-grow rows="1" density="compact" variant="plain" hide-details :readonly="!!r.beat" :aria-label="$t('bigWorld.turn.steps.rumors')" @update:model-value="saved.words[r.key] = $event" />
            <v-btn v-if="!r.beat" size="small" color="primary" variant="flat" prepend-icon="mdi-pin" @click="pin(i)">{{ $t('bigWorld.turn.pin') }}</v-btn>
            <v-chip v-else size="small" color="success" variant="tonal" prepend-icon="mdi-check">{{ $t('nav.tonight') }}</v-chip>
          </div>
        </div>
        <input v-model="ownRumor" class="bare own" :placeholder="$t('bigWorld.turn.ownRumor')" maxlength="300" @keydown.enter="addRumor" />
      </template>

      <footer class="turn__foot">
        <v-btn variant="text" size="small" prepend-icon="mdi-restart" @click="restart">{{ $t('bigWorld.turn.restart') }}</v-btn>
        <v-spacer />
        <v-btn v-if="after" color="primary" variant="flat" append-icon="mdi-arrow-right" @click="next">{{ $t(`bigWorld.turn.steps.${after}`) }}</v-btn>
        <v-btn v-else color="success" variant="flat" prepend-icon="mdi-check" to="/tonight">{{ $t('bigWorld.turn.finish') }}</v-btn>
      </footer>
    </section>

    <RepLogDialog v-model="moreOpen" :subjects="subjects" :subject-id="null" :reason="more" />
  </div>
</template>

<script setup lang="ts">
import FactionAgendaList from '~/components/story/FactionAgendaList.vue'
import StoryClocks from '~/components/story/StoryClocks.vue'
import RepLogDialog from '~/components/reputation/RepLogDialog.vue'
import RepOverview from '~/components/reputation/RepOverview.vue'
import type { AgendaMove, FactionAgenda, LinkedEntity, StoryBeat } from '~~/types/story'
import type { RepSubjectType } from '~~/types/reputation'

/** Between sessions, one step at a time. Nothing changes until something is tapped, and every tap can be taken back. */
const props = defineProps<{ campaignId: number }>()
const story = useStoryBoardStore()
const party = usePartyStore()
const rep = useReputationStore()
const { t } = useI18n()

const STEPS = [
  { key: 'time', icon: 'mdi-calendar-clock', color: '#4f8fe0' },
  { key: 'factions', icon: 'mdi-shield', color: '#e5704b' },
  { key: 'clocks', icon: 'mdi-timer-sand', color: '#d19a2a' },
  { key: 'reputation', icon: 'mdi-scale-balance', color: '#3fa777' },
  { key: 'rumors', icon: 'mdi-ear-hearing', color: '#9575cd' },
] as const
type Step = typeof STEPS[number]['key']
const step = useStoryPref<Step>('turnStep', 'time')
// Where this turn is, kept until it's started over: leaving the page halfway is fine
interface Saved { passed: number, picks: Record<number, AgendaMove & { from: number }>, heard: Record<string, { delta: number, event: number }>, cooled: boolean, own: string[], words: Record<string, string>, pinned: Record<string, number>, seen: Step[] }
const blank = (): Saved => ({ passed: 0, picks: {}, heard: {}, cooled: false, own: [], words: {}, pinned: {}, seen: [] })
const saved = useStoryPref<Saved>('worldTurn', blank())
function without<T>(o: Record<string, T>, key: string | number): Record<string, T> {
  return Object.fromEntries(Object.entries(o).filter(([k]) => k !== String(key)))
}
const done = computed(() => saved.value.seen.filter(s => s !== step.value))
const after = computed(() => STEPS[STEPS.findIndex(s => s.key === step.value) + 1]?.key)
watch(step, (_, was) => {
  if (was && !saved.value.seen.includes(was)) saved.value.seen.push(was)
})
function next() {
  if (after.value) step.value = after.value
}
function restart() {
  saved.value = blank()
  step.value = 'time'
}

// --- time ----------------------------------------------------------------
const passed = computed(() => saved.value.passed)
const moving = ref(false)
const coming = ref(false)
async function pass(days: number) {
  moving.value = true
  try {
    if (!await party.changeNow({ days })) return
    saved.value.passed += days
    // A day nobody gave weather yet: roll the empty days of its month
    if (!party.now?.weather) {
      const [cal, zone] = await Promise.all([
        $fetch<{ config: { current_year: number, current_month: number } | null }>('/api/calendar/config', { query: { campaignId: props.campaignId } }),
        $fetch<{ active_climate_zone_id?: number | null }>(`/api/campaigns/${props.campaignId}`).catch(() => null),
      ])
      if (cal.config) await $fetch('/api/calendar/weather/generate', { method: 'POST', body: { campaignId: props.campaignId, year: cal.config.current_year, month: cal.config.current_month, zoneId: zone?.active_climate_zone_id ?? null } }).catch(() => null)
      await party.load(props.campaignId)
    }
  }
  finally {
    moving.value = false
  }
}

// --- factions ------------------------------------------------------------
const agendas = ref<FactionAgenda[]>([])
const plans = ref(false)
const loadAgendas = async () => {
  agendas.value = await $fetch<FactionAgenda[]>('/api/story/agendas', { query: { campaignId: props.campaignId } })
}
onMounted(() => {
  loadAgendas()
  rep.load(props.campaignId)
})
const live = computed(() => agendas.value.filter(a => a.status === 'active'))
async function patch(a: FactionAgenda, body: Partial<FactionAgenda>) {
  Object.assign(a, await $fetch<FactionAgenda>(`/api/story/agendas/${a.id}`, { method: 'PATCH', body }))
}
async function pick(a: FactionAgenda, m: AgendaMove) {
  saved.value.picks[a.id] = { text: m.text, ticks: m.ticks, from: a.clock_filled }
  if (m.ticks) await patch(a, { clock_filled: a.clock_filled + m.ticks })
}
async function undo(a: FactionAgenda) {
  const was = saved.value.picks[a.id]
  saved.value.picks = without(saved.value.picks, a.id)
  if (was) await patch(a, { clock_filled: was.from })
}
const setMoves = (a: FactionAgenda, moves: AgendaMove[]) => patch(a, { moves })
/** Anyone not decided yet: half of them do something */
async function rollRest() {
  for (const a of live.value.filter(x => !saved.value.picks[x.id])) {
    const options = [...a.moves, { text: a.next_step || t('bigWorld.turn.steady'), ticks: 1 }]
    await pick(a, Math.random() < 0.5 ? { text: t('bigWorld.turn.nothing'), ticks: 0 } : options[Math.floor(Math.random() * options.length)]!)
  }
}
function togglePlans() {
  plans.value = !plans.value
  if (!plans.value) loadAgendas()
}

// --- reputation ------------------------------------------------------------
/** What was played last time, newest session only */
const deeds = computed(() => {
  const played = story.beats.filter(b => b.status === 'played' && b.played_session_id)
  const last = Math.max(0, ...played.map(b => b.played_session_id!))
  return played.filter(b => b.played_session_id === last)
})
const SUBJECTS = ['Faction', 'Location', 'NPC']
const subjects = computed(() => story.entities.filter(e => SUBJECTS.includes(e.type)).map(e => ({ id: e.id, name: e.name, type: e.type as RepSubjectType })))
function witnesses(b: StoryBeat): LinkedEntity[] {
  const list = b.entities.filter(e => SUBJECTS.includes(e.type))
  if (b.location_id && b.location_name && !list.some(e => e.id === b.location_id)) list.push({ id: b.location_id, name: b.location_name, type: 'Location' })
  return list.sort((x, y) => SUBJECTS.indexOf(x.type) - SUBJECTS.indexOf(y.type))
}
const heardKey = (beat: number, who: number) => `${beat}-${who}`
const heardClass = (beat: number, who: number) => {
  const h = saved.value.heard[heardKey(beat, who)]
  return h ? (h.delta > 0 ? 'heard--good' : 'heard--bad') : ''
}
/** Tap again to take it back; the other thumb swaps it */
async function hear(b: StoryBeat, w: LinkedEntity, delta: number) {
  const key = heardKey(b.id, w.id)
  const was = saved.value.heard[key]
  if (was) {
    saved.value.heard = without(saved.value.heard, key)
    await rep.removeEvent(was.event).catch(() => null)
    if (was.delta === delta) return
  }
  const { id } = await rep.log({ subject_id: w.id, delta, reason: b.title, preset: delta > 0 ? 'help' : 'trouble', session_id: b.played_session_id })
  saved.value.heard[key] = { delta, event: id }
}
const more = ref('')
const moreOpen = ref(false)
const standing = ref(false)
async function cool() {
  saved.value.cooled = true
  await $fetch('/api/reputation/advance', { method: 'POST', body: { campaignId: props.campaignId, coolOnly: true } })
  await rep.reload()
}

// --- rumors ------------------------------------------------------------------
const place = computed(() => {
  const id = story.settings.party_location_id
  return id ? story.locations.find(l => l.id === id) ?? null : null
})
const rumors = computed(() => {
  const list: Array<{ key: string, text: string }> = []
  for (const a of agendas.value) {
    const m = saved.value.picks[a.id]
    if (!m?.ticks) continue
    if (a.clock_filled >= a.clock_size) list.unshift({ key: `full-${a.id}`, text: t('bigWorld.turn.rumorFull', { name: a.faction_name, goal: a.goal }) })
    else list.push({ key: `move-${a.id}`, text: t('bigWorld.turn.rumorMove', { name: a.faction_name, move: m.text }) })
  }
  for (const d of deeds.value) if (Object.keys(saved.value.heard).some(k => k.startsWith(`${d.id}-`))) list.push({ key: `deed-${d.id}`, text: t('bigWorld.turn.rumorDeed', { deed: d.title }) })
  const auto = list.slice(0, 5)
  return [...auto, ...saved.value.own.map((text, i) => ({ key: `own-${i}`, text }))].map(r => ({ key: r.key, text: saved.value.words[r.key] ?? r.text, beat: saved.value.pinned[r.key] }))
})
const ownRumor = ref('')
function addRumor() {
  const text = ownRumor.value.trim()
  ownRumor.value = ''
  if (text) saved.value.own.push(text)
}
/** Goes to the end of the next-session list as a loose idea, so nothing already lined up moves */
async function pin(i: number) {
  const r = rumors.value[i]!
  const title = r.text.length > 80 ? `${r.text.slice(0, 77)}…` : r.text
  const beat = await story.addBeat({ title: t('bigWorld.turn.rumorTitle', { text: title }), body: r.text.length > 80 ? r.text : null, kind: 'hook', status: 'idea', location_id: place.value?.id ?? null, in_tray: true })
  saved.value.pinned[r.key] = beat.id
}
</script>

<style scoped>
.turn {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 20px;
}
.turn__steps {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.step {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  border-radius: 10px;
  cursor: pointer;
}
.step:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.step--on {
  background: color-mix(in srgb, var(--step) 20%, transparent) !important;
}
.step__dot {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  color: var(--step);
  border: 2px solid var(--step);
}
.step--done .step__dot {
  color: #fff;
  background: var(--step);
}
.turn__body {
  min-width: 0;
}
.turn__body h2 {
  margin-bottom: 14px;
  font-size: 22px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  align-items: start;
  gap: 12px;
}
.narrow {
  max-width: 620px;
}
.deed {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
}
.deed__title {
  margin-bottom: 8px;
  font-weight: 700;
}
.heard {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 6px;
  font-size: 14px;
  border-radius: 16px;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.heard button {
  padding: 2px 4px;
  opacity: 0.55;
  cursor: pointer;
}
.heard button:hover {
  opacity: 1;
}
.heard--good {
  background: rgba(var(--v-theme-success), 0.3);
}
.heard--bad {
  background: rgba(var(--v-theme-error), 0.3);
}
.rumors {
  display: grid;
  gap: 8px;
  max-width: 820px;
}
.rumor {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 12px;
  border-radius: 10px;
  background: color-mix(in srgb, #d19a2a 11%, transparent);
}
.rumor--pinned {
  opacity: 0.65;
}
.own {
  width: 100%;
  max-width: 820px;
  margin-top: 8px;
  padding: 10px 14px;
}
.turn__foot {
  display: flex;
  align-items: center;
  margin-top: 24px;
  padding-top: 12px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.12);
}
@media (max-width: 960px) {
  .turn {
    grid-template-columns: 1fr;
  }
  .turn__steps {
    flex-flow: row wrap;
  }
}
</style>
