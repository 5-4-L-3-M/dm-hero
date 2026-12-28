<template>
  <div class="road" :class="{ 'road--compact': compact }" :style="{ '--god': god ? tone(god.color) : 'rgb(var(--v-theme-primary))' }">
    <!-- What they're after -->
    <div class="goals">
      <div v-for="g in goals" :key="g.id" class="goal" :class="{ 'goal--done': g.done }">
        <button type="button" class="bare round" :aria-pressed="g.done" :aria-label="g.done ? $t('champions.reached') : $t('champions.notReached')" @click="change(g, { done: !g.done })">
          <v-icon size="21">{{ g.done ? 'mdi-flag-checkered' : 'mdi-flag-outline' }}</v-icon><v-tooltip activator="parent" location="top">{{ g.done ? $t('champions.reached') : $t('champions.notReached') }}</v-tooltip>
        </button>
        <span class="goal__wants">{{ $t('champions.wants') }}</span>
        <input class="bare goal__title" :value="g.title" maxlength="200" :aria-label="$t('champions.goalHint')" @change="retitle(g, $event.target as HTMLInputElement)" @keydown.enter="blur" />
        <button type="button" class="bare round quiet" :aria-label="$t('champions.removeGoal')" @click="removing = g"><v-icon size="17">mdi-close</v-icon><v-tooltip activator="parent" location="top">{{ $t('champions.removeGoal') }}</v-tooltip></button>
        <div v-if="!g.done && (!compact || g.why || g.ends)" class="goal__notes">
          <SharedNote icon="mdi-star-four-points" :text="g.why" :title="$t('champions.why')" :hint="$t('champions.goalWhyHint', { god: god?.name ?? $t('champions.theGod') })" @save="change(g, { why: $event })" />
          <SharedNote icon="mdi-directions-fork" :text="g.ends" :title="$t('champions.ends')" :hint="$t('champions.goalEndsHint')" @save="change(g, { ends: $event })" />
        </div>
      </div>
      <input v-if="naming || !goals.length" ref="nameBox" class="bare goals__new" maxlength="200" :placeholder="$t('champions.goalHint')" @blur="addGoal($event.target as HTMLInputElement)" @keydown.enter="blur" @keydown.esc="naming = false" />
      <button v-else-if="!compact" type="button" class="bare plus" @click="naming = true"><v-icon size="16">mdi-plus</v-icon>{{ $t('champions.addGoal') }}</button>
    </div>

    <!-- The steps, each with the clues that help with it -->
    <ol v-if="steps.length" class="steps">
      <li v-for="s in shownSteps" :key="s.id" class="step" :class="{ 'step--done': s.i < at, 'step--now': s.i === at, 'step--last': s.i === steps.length - 1, 'step--into': over === s.id }" @dragover="hover($event, s.id)" @dragleave="over = null" @drop.prevent="drop(s.id)">
        <button type="button" class="bare step__dot" :aria-label="$t('champions.putHere', { step: nameOf(s.i) })" @click="save({ at: s.i })">
          <v-icon v-if="s.i < at" size="22">mdi-check</v-icon><v-icon v-else-if="s.i === steps.length - 1" size="22">mdi-crown</v-icon><template v-else>{{ s.i + 1 }}</template>
          <v-tooltip activator="parent" location="top">{{ $t(s.i < at ? 'champions.backHere' : s.i === at ? 'champions.isHere' : 'champions.jumpHere') }}</v-tooltip>
        </button>
        <div class="step__box">
          <header class="step__head">
            <input class="bare step__name" :value="s.name" maxlength="60" :placeholder="$t('champions.nameStep')" :aria-label="$t('champions.nameStep')" @change="edit(s.i, { name: ($event.target as HTMLInputElement).value.trim() })" @keydown.enter="blur" />
            <v-menu>
              <template #activator="{ props: menu }">
                <button v-bind="menu" type="button" class="bare round step__loud" :aria-label="$t('champions.howLoud')"><v-icon size="18">{{ LOUD_ICONS[s.loud] }}</v-icon><v-tooltip activator="parent" location="top" max-width="240">{{ $t('champions.reachesBy', { god: god?.name ?? $t('champions.theGod'), how: $t(`champions.loud.${LOUD[s.loud]}`) }) }}</v-tooltip></button>
              </template>
              <v-list density="compact">
                <v-list-subheader>{{ $t('champions.howLoud') }}</v-list-subheader>
                <v-list-item v-for="(l, n) in LOUD" :key="l" :prepend-icon="LOUD_ICONS[n]" :title="$t(`champions.loud.${l}`)" :active="s.loud === n" @click="edit(s.i, { loud: n })" />
              </v-list>
            </v-menu>
            <button v-if="s.i !== at || compact" type="button" class="bare step__count" :aria-expanded="isOpen(s)" @click="toggle(s)">
              <v-icon v-for="k in kindsAt(s.id)" :key="k" size="17" :style="{ color: tone(WAY_LOOKS[k].color) }">{{ WAY_LOOKS[k].icon }}</v-icon>
              {{ $t('champions.clues', { n: cluesAt(s.id).length }, cluesAt(s.id).length) }}<v-icon size="18">{{ isOpen(s) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
            </button>
            <button v-if="s.i === at" type="button" class="bare step__finish" @click="save({ at: at + 1 })"><v-icon size="17">mdi-check</v-icon>{{ $t('champions.stepDone') }}<v-tooltip activator="parent" location="top">{{ $t('champions.stepDoneHint') }}</v-tooltip></button>
            <v-menu v-if="!compact">
              <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare round quiet" :aria-label="$t('common.moreActions')"><v-icon size="18">mdi-dots-horizontal</v-icon></button></template>
              <v-list density="compact">
                <v-list-item prepend-icon="mdi-arrow-up" :title="$t('champions.up')" :disabled="!s.i" @click="move(s.i, -1)" />
                <v-list-item prepend-icon="mdi-arrow-down" :title="$t('champions.down')" :disabled="s.i === steps.length - 1" @click="move(s.i, 1)" />
                <v-list-item prepend-icon="mdi-plus" :title="$t('champions.stepAfter')" :disabled="steps.length >= 12" @click="addStep(s.i + 1)" />
                <v-list-item prepend-icon="mdi-delete-outline" :title="$t('champions.removeStep', { n: s.i + 1 })" @click="save({ steps: steps.filter((_, n) => n !== s.i), at: at > s.i ? at - 1 : at })" />
              </v-list>
            </v-menu>
          </header>
          <!-- Closed, it still says what it's for -->
          <p v-if="!isOpen(s) && s.why" class="step__why">{{ plain(s.why) }}</p>
          <div v-if="isOpen(s) && (!compact || s.why || s.ends)" class="step__notes">
            <SharedNote icon="mdi-star-four-points" :text="s.why" :title="$t('champions.stepWhy')" :hint="$t('champions.stepWhyHint')" @save="edit(s.i, { why: $event })" />
            <SharedNote icon="mdi-directions-fork" :text="s.ends" :title="$t('champions.ends')" :hint="$t('champions.stepEndsHint')" @save="edit(s.i, { ends: $event })" />
          </div>
          <div v-if="isOpen(s)" class="clues">
            <ChampionsClue v-for="c in visible(cluesAt(s.id))" :key="`${c.goal.id}-${c.way.id}`" v-bind="c" :steps="steps" :of="live.length > 1 ? c.goal.title : ''" @change="setClue(c, $event)" @remove="removeClue(c)" @dragstart="dragged = c" @dragend="dragged = over = null" />
            <ChampionsClueNew v-if="live.length" :goals="live" @add="addClue($event, s.id)" />
          </div>
        </div>
      </li>
    </ol>
    <!-- Nothing yet: what to do first -->
    <div v-else-if="!compact" class="begin">
      <v-icon size="30">mdi-stairs</v-icon>
      <p><b>{{ $t('champions.beginTitle') }}</b><br />{{ $t('champions.beginText') }}</p>
      <v-btn color="primary" variant="flat" prepend-icon="mdi-stairs" @click="start">{{ $t('champions.start') }}</v-btn>
    </div>

    <!-- Clues that fit no step (yet) -->
    <section v-if="steps.length ? !compact || cluesAt(null).length : live.length" class="any" :class="{ 'any--into': over === 0 }" @dragover="hover($event, 0)" @dragleave="over = null" @drop.prevent="drop(null)">
      <h3 v-if="steps.length"><v-icon size="20">mdi-all-inclusive</v-icon>{{ $t('champions.anyTime') }}<small v-if="!compact">{{ $t('champions.anyTimeHint') }}</small></h3>
      <div class="clues">
        <ChampionsClue v-for="c in visible(cluesAt(null))" :key="`${c.goal.id}-${c.way.id}`" v-bind="c" :steps="steps" :of="live.length > 1 ? c.goal.title : ''" @change="setClue(c, $event)" @remove="removeClue(c)" @dragstart="dragged = c" @dragend="dragged = over = null" />
        <ChampionsClueNew v-if="live.length" :goals="live" @add="addClue($event, null)" />
      </div>
    </section>
    <button v-if="away" type="button" class="bare plus" @click="everywhere = true">{{ $t('champions.hidden', { n: away }) }}</button>

    <UiDeleteConfirmDialog v-if="removing" :model-value="true" :title="$t('champions.removeGoal')" :message="removing.title" @update:model-value="removing = null" @confirm="world.remove('goals', removing!.id); removing = null" @cancel="removing = null" />
  </div>
</template>

<script setup lang="ts">
import { LOUD, LOUD_ICONS, WAY_KINDS, WAY_LOOKS, type ChampionPath, type Goal, type PathStep, type Way } from '~~/types/champions'

/** A champion's road: what they want, the steps to get there, and under each step the clues that help with it. Nothing moves by itself. */
const props = defineProps<{ playerId: number, /** Only clues around the party */ here?: boolean, /** In the side panel: just where they are now */ compact?: boolean }>()
interface Clue { goal: Goal, way: Way, i: number }
const world = useWorldStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()
const { isHere } = useChampionPlace()

const path = computed(() => world.pathOf(props.playerId))
const god = computed(() => world.godOf(path.value?.god_id))
const steps = computed(() => path.value?.steps ?? [])
const at = computed(() => path.value?.at ?? 0)
const goals = computed(() => world.goals.filter(g => g.player_id === props.playerId && !(props.compact && g.done)))
const live = computed(() => goals.value.filter(g => !g.done))
const nameOf = (i: number) => steps.value[i]?.name || t('champions.step', { n: i + 1 })
const shownSteps = computed(() => steps.value.map((s, i) => ({ ...s, i })).filter(s => !props.compact || s.i === Math.min(at.value, steps.value.length - 1)))

/** The first line, without its markup */
const plain = (text: string) => text.split('\n').find(l => l.trim())!.replace(/^[#\-*\s]+|\*\*/g, '')
const failed = () => snackbar.error(t('champions.saveFailed'))
const save = (patch: Partial<ChampionPath>) => world.savePath(props.playerId, patch).catch(failed)
const change = (g: Goal, patch: Partial<Goal>) => world.change('goals', g.id, patch).catch(failed)
const blur = (e: KeyboardEvent) => (e.target as HTMLInputElement).blur()

// --- steps -------------------------------------------------------------------
const edit = (i: number, patch: Partial<PathStep>) => save({ steps: steps.value.map((s, n) => (n === i ? { ...s, ...patch } : s)) })
const nextId = () => Math.max(0, ...steps.value.map(s => s.id)) + 1
function move(i: number, by: number) {
  const list = [...steps.value]
  list.splice(i + by, 0, ...list.splice(i, 1))
  save({ steps: list })
}
function addStep(i: number) {
  const list = [...steps.value]
  list.splice(i, 0, { id: nextId(), name: '', loud: steps.value[i - 1]?.loud ?? 0 })
  save({ steps: list, at: at.value >= i ? at.value + 1 : at.value })
}
/** Three empty steps and the last one, louder along the way, for the DM to name */
const start = () => save({ steps: [0, 1, 2, 3].map((loud, i) => ({ id: i + 1, name: i === 3 ? t('champions.last') : '', loud })), at: 0 })

const opened = ref<number[]>([])
const isOpen = (s: { id: number, i: number }) => (s.i === at.value) !== opened.value.includes(s.id)
const toggle = (s: { id: number }) => (opened.value = opened.value.includes(s.id) ? opened.value.filter(x => x !== s.id) : [...opened.value, s.id])
watch(() => [props.playerId, at.value], () => (opened.value = []))

// --- clues -------------------------------------------------------------------
const all = computed<Clue[]>(() => live.value.flatMap(goal => goal.ways.map((way, i) => ({ goal, way, i }))))
/** null = tied to no step, or to one that's gone */
const cluesAt = (id: number | null) => all.value.filter(c => (id ? c.way.step === id : !steps.value.some(s => s.id === c.way.step)))
const kindsAt = (id: number) => WAY_KINDS.filter(k => cluesAt(id).some(c => c.way.kind === k))
const everywhere = ref(false)
watch(() => [props.here, props.playerId], () => (everywhere.value = false))
const visible = (list: Clue[]) => list.filter(c => !props.here || everywhere.value || isHere(c.way))
const away = computed(() => all.value.length - visible(all.value).length)

const setClue = (c: Clue, patch: Partial<Way>) => change(c.goal, { ways: c.goal.ways.map((w, n) => (n === c.i ? { ...w, ...patch, ...(patch.text ? { entity_id: entityIn(patch.text) } : {}) } : w)) })
const removeClue = (c: Clue) => change(c.goal, { ways: c.goal.ways.filter((_, n) => n !== c.i) })
function addClue({ goal, kind, text }: { goal: number, kind: Way['kind'], text: string }, step: number | null) {
  const g = live.value.find(x => x.id === goal)
  if (g) change(g, { ways: [...g.ways, { id: Math.max(0, ...g.ways.map(w => w.id)) + 1, kind, text, state: 'open', entity_id: entityIn(text), step }] })
}
/** The longest entry name the text holds: that's who or where it's about */
function entityIn(text: string): number | null {
  const words = ` ${text.toLowerCase()} `
  return story.entities.filter(e => e.name.length > 2 && words.includes(e.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0]?.id ?? null
}
const dragged = ref<Clue | null>(null)
const over = ref<number | null>(null)
function hover(e: DragEvent, id: number) {
  if (!dragged.value) return
  e.preventDefault()
  over.value = id
}
function drop(step: number | null) {
  if (dragged.value) setClue(dragged.value, { step })
  dragged.value = over.value = null
}

// --- goals -------------------------------------------------------------------
const naming = ref(false)
const nameBox = ref<HTMLInputElement | null>(null)
watch(naming, async (on) => {
  await nextTick()
  if (on) nameBox.value?.focus()
})
const removing = ref<Goal | null>(null)
function addGoal(box: HTMLInputElement) {
  naming.value = false
  if (box.value.trim()) world.add('goals', { player_id: props.playerId, title: box.value.trim() }).catch(failed)
}
function retitle(g: Goal, box: HTMLInputElement) {
  if (box.value.trim()) change(g, { title: box.value.trim() })
  else box.value = g.title
}
</script>

<style scoped>
.goals {
  display: grid;
  gap: 2px;
  margin-bottom: 16px;
}
.goal {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 16px;
}
.goal > .round:first-child {
  color: rgb(var(--v-theme-primary));
}
.goal {
  flex-wrap: wrap;
}
.goal__notes,
.step__notes {
  display: grid;
  flex: 1 0 100%;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
  gap: 12px 26px;
  align-items: start;
  padding: 4px 4px 10px 40px;
}
.step__notes {
  padding: 10px 4px 4px 0;
}
.road--compact .goal__notes {
  padding-left: 4px;
}
.step__why {
  margin: 0 0 4px;
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.8;
}
.goal__wants {
  opacity: 0.75;
}
.goal__title {
  flex: 1;
  min-width: 0;
  padding: 4px 6px;
  font-weight: 700;
  border-radius: 7px;
}
.goal--done {
  opacity: 0.55;
}
.goals__new {
  padding: 9px 14px;
  border: 1.5px dashed rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 12px;
}
.goal__title:hover,
.goal__title:focus,
.step__name:hover,
.step__name:focus {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.round {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
}
.round:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.quiet {
  opacity: 0;
}
.goal:hover .quiet,
.step__box:hover .quiet,
.quiet:focus-visible {
  opacity: 0.75;
}
.plus {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  padding: 4px 10px;
  font-size: 13.5px;
  border-radius: 14px;
  opacity: 0.7;
  cursor: pointer;
}
.plus:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
  opacity: 1;
}
.steps {
  padding: 0;
  margin: 0;
  list-style: none;
}
.step {
  position: relative;
  padding: 0 0 12px 58px;
}
.road--compact .step {
  padding-left: 0;
}
.road--compact .step__dot,
.road--compact .step::before {
  display: none;
}
.step::before {
  position: absolute;
  top: 20px;
  bottom: -14px;
  left: 20px;
  width: 3px;
  content: '';
  background: rgba(var(--v-theme-on-surface), 0.14);
}
.step--done::before {
  background: color-mix(in srgb, var(--god) 75%, transparent);
}
.step--last::before {
  display: none;
}
.step__dot {
  position: absolute;
  top: 5px;
  left: 0;
  display: grid;
  place-items: center;
  width: 43px;
  height: 43px;
  font-size: 17px;
  font-weight: 800;
  cursor: pointer;
  background: rgb(var(--v-theme-surface));
  border: 2px solid rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 50%;
}
.step__dot:hover {
  border-color: rgb(var(--v-theme-primary));
}
.step--last .step__dot {
  color: #e3c04f;
  border-color: #e3c04f;
}
.step--done .step__dot {
  color: rgb(var(--v-theme-surface));
  background: var(--god);
  border-color: var(--god);
}
.step--now .step__dot {
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  border-color: rgb(var(--v-theme-primary));
  box-shadow: 0 0 0 5px rgba(var(--v-theme-primary), 0.22);
}
.step__box {
  padding: 8px 10px 8px 14px;
  background: rgb(var(--v-theme-surface));
  border: 2px solid transparent;
  border-radius: 15px;
}
.road--compact .step__box {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.step--now .step__box {
  padding-bottom: 14px;
  border-color: rgb(var(--v-theme-primary));
}
.step--into .step__box {
  border: 2px dashed rgb(var(--v-theme-primary));
}
.step__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.step__name {
  flex: 1 1 140px;
  min-width: 0;
  padding: 5px 7px;
  margin-left: -7px;
  font-size: 16px;
  font-weight: 700;
  border-radius: 7px;
}
.step--now .step__name {
  font-size: 19px;
}
.step__loud {
  opacity: 0.65;
}
.step__count {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 8px;
  font-size: 13.5px;
  border-radius: 16px;
  opacity: 0.85;
  cursor: pointer;
}
.step__count:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.step__finish {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 14px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  border-radius: 10px;
}
.clues {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
  gap: 9px;
  align-items: start;
  margin-top: 10px;
}
.any {
  padding: 4px 0 10px;
  border: 2px dashed transparent;
  border-radius: 14px;
}
.any--into {
  border-color: rgb(var(--v-theme-primary));
}
.any h3 {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 9px;
  font-size: 16px;
}
.any small {
  font-weight: 400;
  opacity: 0.7;
}
.begin {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  padding: 16px 18px;
  margin-bottom: 14px;
  background: rgb(var(--v-theme-surface));
  border-radius: 15px;
}
.begin p {
  flex: 1 1 260px;
  margin: 0;
  font-size: 14.5px;
}
@media (hover: none) {
  .quiet {
    opacity: 0.7;
  }
}
</style>
