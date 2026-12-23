<template>
  <div class="track" :style="{ '--god': god ? tone(god.color) : 'rgb(var(--v-theme-primary))' }">
    <!-- The road: one stone per step, the last one is being a champion again -->
    <ol v-if="!editing" class="road">
      <li v-for="(s, i) in path.steps" :key="i" class="road__step" :class="{ 'road__step--on': i < path.at, 'road__step--now': i === path.at - 1, 'road__step--last': i === path.steps.length - 1 }">
        <button type="button" class="bare road__stone" :aria-current="i === path.at - 1 ? 'step' : undefined" :aria-label="nameOf(i)" @click="go(i)">
          <svg v-if="i === path.steps.length - 1" viewBox="0 0 80 80" class="road__crown" aria-hidden="true"><path v-for="a in RAYS" :key="a" d="M40 1 L43.5 10 H36.5 Z" :transform="`rotate(${a} 40 40)`" /></svg>
          <GodsSymbol :god="god" :size="i === path.steps.length - 1 ? 54 : 40" :lit="i < path.at" />
        </button>
        <span class="road__name">{{ nameOf(i) }}</span>
        <span class="road__loud"><v-icon size="15">{{ LOUD_ICONS[s.loud] }}</v-icon><v-tooltip activator="parent" location="bottom">{{ $t(`champions.loud.${LOUD[s.loud]}`) }}</v-tooltip></span>
      </li>
    </ol>

    <!-- Naming the steps, how loud the god may be at each, their order -->
    <draggable v-else v-model="steps" item-key="key" handle=".edit__drag" tag="div" class="edit" :animation="160" @end="save">
      <template #item="{ element: s, index: i }">
        <div class="edit__row">
          <v-icon size="18" class="edit__drag">mdi-drag-vertical</v-icon>
          <span class="edit__n">{{ i + 1 }}</span>
          <v-text-field v-model="s.name" :placeholder="$t('champions.nameStep')" density="compact" variant="outlined" hide-details maxlength="60" class="edit__name" @blur="save" @keydown.enter="save" />
          <span class="edit__louds" role="group">
            <button v-for="(l, n) in LOUD" :key="l" type="button" class="bare edit__loud" :class="{ 'edit__loud--on': s.loud === n }" :aria-pressed="s.loud === n" :aria-label="$t(`champions.loud.${l}`)" @click="setLoud(i, n)">
              <v-icon size="18">{{ LOUD_ICONS[n] }}</v-icon>
              <v-tooltip activator="parent" location="top">{{ $t(`champions.loud.${l}`) }}</v-tooltip>
            </button>
          </span>
          <v-btn icon="mdi-close" size="x-small" variant="text" :aria-label="$t('champions.removeStep', { n: i + 1 })" @click="drop(i)" />
        </div>
      </template>
      <template #footer>
        <v-btn v-if="steps.length < 12" size="small" variant="tonal" prepend-icon="mdi-plus" class="align-self-start" @click="addStep">{{ $t('champions.addStep') }}</v-btn>
      </template>
    </draggable>
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import { LOUD, LOUD_ICONS, type ChampionPath, type PathStep } from '~~/types/champions'

/** A champion's road back to their god. Click a stone to put them there; click the one they're on to step back. */
const props = defineProps<{ path: ChampionPath, editing?: boolean }>()
const store = useWorldStore()
const tone = useThemeTone()
const { t } = useI18n()
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30)
const god = computed(() => store.godOf(props.path.god_id))
const nameOf = (i: number) => props.path.steps[i]!.name || t('champions.step', { n: i + 1 })
const go = (i: number) => store.savePath(props.path.player_id, { at: props.path.at === i + 1 ? i : i + 1 })

// The key only keeps rows apart while they're dragged
let n = 0
const steps = ref<Array<PathStep & { key: number }>>([])
watch(() => props.editing, (on) => {
  if (on) steps.value = props.path.steps.map(s => ({ ...s, key: n++ }))
}, { immediate: true })
const save = () => store.savePath(props.path.player_id, { steps: steps.value.map(({ name, loud }) => ({ name, loud })) })
function setLoud(i: number, loud: number) {
  steps.value[i]!.loud = loud
  save()
}
/** New ones go before the last: that one stays the goal */
function addStep() {
  steps.value.splice(Math.max(0, steps.value.length - 1), 0, { name: '', loud: steps.value.at(-2)?.loud ?? 0, key: n++ })
  save()
}
function drop(i: number) {
  steps.value.splice(i, 1)
  save()
}
</script>

<style scoped>
.road {
  display: flex;
  list-style: none;
  padding: 0;
  margin: 0;
}
.road__step {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
}
.road__step::before {
  content: '';
  position: absolute;
  top: 31px;
  right: 50%;
  width: 100%;
  border-top: 3px dotted color-mix(in srgb, var(--god) 45%, transparent);
}
.road__step:first-child::before {
  display: none;
}
.road__step--on::before {
  border-top-style: solid;
  border-color: var(--god);
}
.road__stone {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  max-width: 66px;
  height: 66px;
  cursor: pointer;
}
.road__stone:hover :deep(.symbol) {
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--god) 35%, transparent);
}
.road__step--now :deep(.symbol) {
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--god) 40%, transparent);
}
.road__crown {
  position: absolute;
  width: 74px;
  height: 74px;
  fill: color-mix(in srgb, var(--god) 35%, transparent);
}
.road__step--on .road__crown {
  fill: var(--god);
}
.road__name {
  padding: 0 4px;
  font-size: 13px;
  line-height: 1.25;
  opacity: 0.7;
  overflow-wrap: anywhere;
}
.road__step--on .road__name {
  opacity: 1;
}
.road__step--now .road__name {
  padding: 1px 9px;
  border-radius: 10px;
  font-weight: 700;
  background: color-mix(in srgb, var(--god) 28%, transparent);
}
.road__loud {
  opacity: 0.55;
}
.edit {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.edit__row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.edit__drag {
  cursor: grab;
  opacity: 0.5;
}
.edit__n {
  width: 18px;
  font-weight: 700;
  text-align: center;
  color: var(--god);
}
.edit__name {
  flex: 1 1 160px;
  max-width: 420px;
}
.edit__louds {
  display: flex;
}
.edit__loud {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  opacity: 0.45;
  cursor: pointer;
}
.edit__loud:hover {
  opacity: 1;
}
.edit__loud--on {
  opacity: 1;
  background: color-mix(in srgb, var(--god) 32%, transparent);
}
</style>
