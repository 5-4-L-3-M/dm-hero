<template>
  <div class="goals">
    <article v-for="g in goals" :key="g.id" class="goal" :class="{ 'goal--done': g.done }">
      <header class="goal__head">
        <button type="button" class="bare goal__flag" :aria-pressed="g.done" :aria-label="g.done ? $t('champions.reached') : $t('champions.notReached')" @click="store.change('goals', g.id, { done: !g.done })">
          <v-icon size="22">{{ g.done ? 'mdi-flag-checkered' : 'mdi-flag-outline' }}</v-icon>
          <v-tooltip activator="parent" location="top">{{ g.done ? $t('champions.reached') : $t('champions.notReached') }}</v-tooltip>
        </button>
        <input :value="g.title" class="bare goal__title" maxlength="200" :aria-label="$t('champions.goalHint')" @change="retitle(g, $event.target as HTMLInputElement)" @keydown.enter="($event.target as HTMLInputElement).blur()" />
        <v-btn icon="mdi-delete-outline" size="x-small" variant="text" class="quiet" :aria-label="$t('champions.removeGoal')" @click="removing = g" />
      </header>

      <template v-if="!g.done">
        <div v-for="{ w, i } in shownWays(g)" :key="i" class="way" :class="`way--${w.state}`" :style="{ '--way': tone(WAY_LOOKS[w.kind].color) }">
          <span class="way__kind"><v-icon size="17">{{ WAY_LOOKS[w.kind].icon }}</v-icon><v-tooltip activator="parent" location="left">{{ $t(`champions.kinds.${w.kind}`) }}</v-tooltip></span>
          <input v-if="writing === `${g.id}-${i}`" v-focus :value="w.text" class="bare way__edit" maxlength="400" @blur="rewrite(g, i, ($event.target as HTMLInputElement).value)" @keydown.enter="($event.target as HTMLInputElement).blur()" @keydown.esc="writing = null" />
          <SharedFormattedText v-else :text="w.text" class="way__text" @click="writing = `${g.id}-${i}`" />
          <v-menu>
            <template #activator="{ props: menu }">
              <button v-bind="menu" type="button" class="bare way__state" :aria-label="$t(`champions.states.${w.state}`)"><v-icon size="17">{{ WAY_STATE_ICONS[w.state] }}</v-icon>{{ $t(`champions.states.${w.state}`) }}</button>
            </template>
            <v-list density="compact">
              <v-list-item v-for="s in WAY_STATES" :key="s" :prepend-icon="WAY_STATE_ICONS[s]" :title="$t(`champions.states.${s}`)" :active="w.state === s" @click="setWay(g, i, { state: s })" />
              <v-divider />
              <v-list-item prepend-icon="mdi-playlist-plus" :title="$t('champions.toNext')" @click="toNext(g, w)" />
              <v-list-item prepend-icon="mdi-delete-outline" :title="$t('champions.removeWay')" @click="saveWays(g, g.ways.filter((_, n) => n !== i))" />
            </v-list>
          </v-menu>
        </div>
        <button v-if="g.ways.length > shownWays(g).length" type="button" class="bare goal__more" @click="everywhere = true">{{ $t('champions.hidden', { n: g.ways.length - shownWays(g).length }) }}</button>

        <!-- Another way in: click what kind it is, then write it -->
        <div v-if="adding?.goal === g.id" class="way" :style="{ '--way': tone(WAY_LOOKS[adding.kind].color) }">
          <span class="way__kind"><v-icon size="17">{{ WAY_LOOKS[adding.kind].icon }}</v-icon></span>
          <input v-focus class="bare way__edit" maxlength="400" :placeholder="$t('champions.wayHint')" @blur="addWay(g, ($event.target as HTMLInputElement).value)" @keydown.enter="($event.target as HTMLInputElement).blur()" @keydown.esc="adding = null" />
        </div>
        <div v-else-if="g.ways.length < 12" class="goal__add">
          <button v-for="k in WAY_KINDS" :key="k" type="button" class="bare kind" :style="{ '--way': tone(WAY_LOOKS[k].color) }" :aria-label="$t(`champions.kinds.${k}`)" @click="adding = { goal: g.id, kind: k }">
            <v-icon size="17">{{ WAY_LOOKS[k].icon }}</v-icon><span>{{ $t(`champions.kinds.${k}`) }}</span>
          </button>
        </div>
      </template>
    </article>

    <input v-if="naming" v-focus class="bare goals__new" maxlength="200" :placeholder="$t('champions.goalHint')" @blur="addGoal(($event.target as HTMLInputElement).value)" @keydown.enter="($event.target as HTMLInputElement).blur()" @keydown.esc="naming = false" />
    <v-btn v-else size="small" variant="tonal" prepend-icon="mdi-flag-plus-outline" class="align-self-start" @click="naming = true">{{ $t('champions.addGoal') }}</v-btn>

    <UiDeleteConfirmDialog v-if="removing" :model-value="true" :title="$t('champions.removeGoal')" :message="removing.title" @update:model-value="removing = null" @confirm="store.remove('goals', removing!.id); removing = null" @cancel="removing = null" />
  </div>
</template>

<script setup lang="ts">
import { WAY_KINDS, WAY_LOOKS, WAY_STATES, WAY_STATE_ICONS, type Goal, type Way, type WayKind } from '~~/types/champions'

/** What a champion is after, and the ways they could get there. `here` keeps to what's around the party. */
const props = defineProps<{ playerId: number, here?: boolean }>()
const store = useWorldStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()
const { isHere } = useChampionPlace()
const vFocus = { mounted: (el: HTMLInputElement) => el.focus() }

const goals = computed(() => store.goals.filter(g => g.player_id === props.playerId && !(props.here && g.done)))
const everywhere = ref(false)
watch(() => [props.here, props.playerId], () => (everywhere.value = false))
const shownWays = (g: Goal) => g.ways.map((w, i) => ({ w, i })).filter(({ w }) => !props.here || everywhere.value || isHere(w))

const adding = ref<{ goal: number, kind: WayKind } | null>(null)
const writing = ref<string | null>(null)
const naming = ref(false)
const removing = ref<Goal | null>(null)

/** The longest entry name the text holds: that's who or where it's about */
function entityIn(text: string): number | null {
  const words = ` ${text.toLowerCase()} `
  return story.entities.filter(e => e.name.length > 2 && words.includes(e.name.toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0]?.id ?? null
}
const saveWays = (g: Goal, ways: Way[]) => store.change('goals', g.id, { ways }).catch(() => snackbar.error(t('champions.saveFailed')))
const setWay = (g: Goal, i: number, patch: Partial<Way>) => saveWays(g, g.ways.map((w, n) => (n === i ? { ...w, ...patch } : w)))
function rewrite(g: Goal, i: number, value: string) {
  if (!writing.value) return
  writing.value = null
  const text = value.trim()
  if (text && text !== g.ways[i]!.text) setWay(g, i, { text, entity_id: entityIn(text) })
}
function addWay(g: Goal, value: string) {
  const kind = adding.value?.kind
  adding.value = null
  const text = value.trim()
  if (kind && text) saveWays(g, [...g.ways, { kind, text, state: 'open', entity_id: entityIn(text) }])
}
function addGoal(value: string) {
  naming.value = false
  if (value.trim()) store.add('goals', { player_id: props.playerId, title: value.trim() }).catch(() => snackbar.error(t('champions.saveFailed')))
}
function retitle(g: Goal, box: HTMLInputElement) {
  if (box.value.trim()) store.change('goals', g.id, { title: box.value.trim() })
  else box.value = g.title
}
/** A scene of theirs at the end of the next-session list; that's what relights their candle */
async function toNext(g: Goal, w: Way) {
  try {
    await story.addBeat({ title: w.text.slice(0, 200), body: g.title, kind: w.kind === 'roll' ? 'scene' : w.kind === 'person' ? 'social' : 'hook', in_tray: true, entity_ids: [props.playerId, ...(w.entity_id ? [w.entity_id] : [])] })
    snackbar.success(t('champions.inNext'))
  }
  catch {
    snackbar.error(t('champions.saveFailed'))
  }
}
</script>

<style scoped>
.goals {
  max-width: 820px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.goal__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.goal__flag {
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
}
.goal__title {
  flex: 1;
  min-width: 0;
  padding: 3px 6px;
  font-size: 16px;
  font-weight: 700;
  border-radius: 6px;
}
.goal__title:hover,
.goal__title:focus {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.goal--done .goal__title {
  opacity: 0.6;
}
.quiet {
  opacity: 0;
}
.goal:hover .quiet,
.quiet:focus-visible {
  opacity: 0.8;
}
.way {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 4px 0;
}
.way__kind {
  display: grid;
  place-items: center;
  flex: 0 0 28px;
  height: 28px;
  border-radius: 50%;
  color: rgb(var(--v-theme-surface));
  background: var(--way);
}
.way__text {
  flex: 1;
  min-width: 0;
  cursor: text;
}
.way__text :deep(p) {
  margin: 0;
}
.way__edit,
.goals__new {
  flex: 1;
  min-width: 0;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.way__state {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  padding: 2px 9px;
  font-size: 13px;
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.07);
  cursor: pointer;
}
.way__state:hover {
  background: rgba(var(--v-theme-on-surface), 0.14);
}
.way--hinted .way__state {
  background: color-mix(in srgb, var(--way) 24%, transparent);
}
.way--used .way__kind,
.way--closed .way__kind {
  color: var(--way);
  background: color-mix(in srgb, var(--way) 18%, transparent);
}
.way--used .way__text,
.way--closed .way__text {
  opacity: 0.55;
}
.way--closed .way__text {
  text-decoration: line-through;
}
.goal__add {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding-top: 4px;
}
.kind {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  font-size: 13px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--way) 55%, transparent);
  cursor: pointer;
}
.kind .v-icon {
  color: var(--way);
}
.kind:hover {
  background: color-mix(in srgb, var(--way) 26%, transparent);
}
.goal__more {
  font-size: 13px;
  opacity: 0.65;
  cursor: pointer;
}
.goal__more:hover {
  opacity: 1;
}
</style>
