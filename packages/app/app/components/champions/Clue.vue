<template>
  <article class="clue" :class="`clue--${way.state}`" :style="{ '--k': tone(WAY_LOOKS[way.kind].color) }" :draggable="!writing">
    <button v-if="about?.image_url" type="button" class="bare clue__pic" :aria-label="about.name" @click="openEntry(about.type, about.id, about.name, $event.target as Element)"><img :src="`/uploads/${about.image_url}`" alt="" loading="lazy" draggable="false" /></button>
    <span v-else class="clue__pic"><v-icon size="24">{{ WAY_LOOKS[way.kind].icon }}</v-icon></span>
    <div class="clue__main">
      <v-menu>
        <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare clue__kind"><v-icon size="15">{{ WAY_LOOKS[way.kind].icon }}</v-icon>{{ $t(`champions.kinds.${way.kind}`) }}<em v-if="of">{{ of }}</em></button></template>
        <v-list density="compact">
          <v-list-item v-for="k in WAY_KINDS" :key="k" :title="$t(`champions.kinds.${k}`)" :active="way.kind === k" @click="$emit('change', { kind: k })"><template #prepend><v-icon size="18" class="mr-3" :color="tone(WAY_LOOKS[k].color)">{{ WAY_LOOKS[k].icon }}</v-icon></template></v-list-item>
        </v-list>
      </v-menu>
      <textarea v-if="writing" v-focus class="bare clue__edit" rows="2" maxlength="400" :value="way.text" @blur="rewrite($event.target as HTMLTextAreaElement)" @keydown.enter.prevent="($event.target as HTMLTextAreaElement).blur()" @keydown.esc="writing = false" />
      <SharedFormattedText v-else :text="way.text || about?.name || ''" class="clue__text" @click="writing = true" />
    </div>
    <v-menu>
      <template #activator="{ props: menu }">
        <button v-bind="menu" type="button" class="bare clue__state"><v-icon size="16">{{ WAY_STATE_ICONS[way.state] }}</v-icon>{{ $t(`champions.states.${way.state}`) }}<v-tooltip activator="parent" location="top" max-width="240">{{ $t(`champions.stateHint.${way.state}`) }}</v-tooltip></button>
      </template>
      <v-list density="compact">
        <v-list-item v-for="s in WAY_STATES" :key="s" :prepend-icon="WAY_STATE_ICONS[s]" :title="$t(`champions.states.${s}`)" :subtitle="$t(`champions.stateHint.${s}`)" :active="way.state === s" @click="$emit('change', { state: s })" />
        <v-divider />
        <v-list-item prepend-icon="mdi-playlist-plus" :title="$t('champions.toNext')" @click="toNext" />
        <template v-if="steps.length">
          <v-list-item v-for="(s, n) in steps.filter(s => s.id !== way.step)" :key="s.id" prepend-icon="mdi-stairs" :title="$t('champions.moveTo', { step: s.name || $t('champions.step', { n: steps.indexOf(s) + 1 }) })" :class="{ 'mt-1': !n }" @click="$emit('change', { step: s.id })" />
        </template>
        <v-list-item prepend-icon="mdi-delete-outline" :title="$t('champions.removeWay')" @click="$emit('remove')" />
      </v-list>
    </v-menu>
  </article>
</template>

<script setup lang="ts">
import { WAY_KINDS, WAY_LOOKS, WAY_STATES, WAY_STATE_ICONS, type Goal, type PathStep, type Way } from '~~/types/champions'

/** One clue: what sort it is, who or where it's about, and whether they found it */
const props = defineProps<{ goal: Goal, way: Way, i: number, steps: PathStep[], /** The goal's name, when there's more than one */ of?: string }>()
const emit = defineEmits<{ change: [patch: Partial<Way>], remove: [] }>()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const openEntry = useOpenEntry()
const tone = useThemeTone()
const { t } = useI18n()
const vFocus = { mounted: (el: HTMLElement) => el.focus() }
const about = computed(() => story.entityById(props.way.entity_id))
const writing = ref(false)
function rewrite(box: HTMLTextAreaElement) {
  if (!writing.value) return
  writing.value = false
  const text = box.value.trim()
  if (text && text !== props.way.text) emit('change', { text })
}
/** A scene of theirs at the end of the run sheet */
async function toNext() {
  const { way, goal } = props
  try {
    await story.addBeat({ title: way.text.slice(0, 200), body: goal.title, kind: way.kind === 'roll' ? 'scene' : way.kind === 'person' ? 'social' : 'hook', in_tray: true, entity_ids: [goal.player_id, ...(way.entity_id ? [way.entity_id] : [])] })
    snackbar.success(t('champions.inNext'))
  }
  catch {
    snackbar.error(t('champions.saveFailed'))
  }
}
</script>

<style scoped>
.clue {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 70px;
  padding: 8px 10px;
  cursor: grab;
  background: color-mix(in srgb, var(--k) 12%, transparent);
  border-radius: 13px;
}
.clue__pic {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  overflow: hidden;
  color: var(--k);
  background: color-mix(in srgb, var(--k) 24%, transparent);
  border-radius: 12px;
}
button.clue__pic {
  cursor: pointer;
}
.clue__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.clue__main {
  flex: 1;
  min-width: 0;
}
.clue__kind {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  color: var(--k);
}
.clue__kind em {
  overflow: hidden;
  font-style: normal;
  font-weight: 400;
  opacity: 0.8;
}
.clue__text {
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.35;
  cursor: text;
}
.clue__text :deep(p) {
  margin: 0;
}
.clue__edit {
  width: 100%;
  padding: 4px 8px;
  resize: none;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 7px;
}
.clue__state {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 15px;
}
.clue__state:hover {
  background: rgba(var(--v-theme-on-surface), 0.16);
}
.clue--hinted .clue__state {
  color: color-mix(in srgb, #e3c04f 70%, rgb(var(--v-theme-on-surface)));
  background: rgba(227, 192, 79, 0.2);
}
.clue--used .clue__state {
  color: color-mix(in srgb, #6fbf5a 70%, rgb(var(--v-theme-on-surface)));
  background: rgba(111, 191, 90, 0.2);
}
.clue--closed {
  opacity: 0.55;
}
</style>
