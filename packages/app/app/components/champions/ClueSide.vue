<template>
  <SharedSidePage v-if="goal && way" :key="`${goal.id}-${way.id}`" :model-value="true" :title="scene ? scene.title : who?.first ? $t('champions.clueOf', { name: who.first }) : $t('champions.addClue')" :icon="WAY_LOOKS[way.kind].icon" :color="WAY_LOOKS[way.kind].color" @update:model-value="v => { if (!v) world.clue = null }">
    <div v-if="scene" class="px-3 pb-6">
      <v-btn size="small" variant="text" prepend-icon="mdi-arrow-left" @click="sceneId = null">{{ $t('champions.backToClue') }}</v-btn>
      <RunScene :beat="scene" :color="tone('#edb565')" alone />
    </div>
    <article v-else class="page" :style="{ '--k': tone(WAY_LOOKS[way.kind].color) }">
      <header>
        <v-menu>
          <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare kind"><v-icon size="18">{{ WAY_LOOKS[way.kind].icon }}</v-icon>{{ $t(`champions.kinds.${way.kind}`) }}<v-icon size="16">mdi-menu-down</v-icon></button></template>
          <v-list density="compact"><v-list-item v-for="k in WAY_KINDS" :key="k" :title="$t(`champions.kinds.${k}`)" :active="way.kind === k" @click="save({ kind: k })"><template #prepend><v-icon size="18" class="mr-3" :color="tone(WAY_LOOKS[k].color)">{{ WAY_LOOKS[k].icon }}</v-icon></template></v-list-item></v-list>
        </v-menu>
        <textarea ref="head" class="bare title" rows="1" maxlength="400" :value="way.text" :placeholder="$t('champions.wayHint')" :aria-label="$t('champions.wayHint')" @input="fit" @change="retitle" @keydown.enter.prevent="($event.target as HTMLTextAreaElement).blur()" />
      </header>

      <!-- Did they find it? One click -->
      <div class="states" role="group">
        <button v-for="s in WAY_STATES" :key="s" type="button" class="bare" :class="{ on: way.state === s }" :aria-pressed="way.state === s" @click="save({ state: s })"><v-icon size="17">{{ WAY_STATE_ICONS[s] }}</v-icon>{{ $t(`champions.states.${s}`) }}<v-tooltip activator="parent" location="top" max-width="240">{{ $t(`champions.stateHint.${s}`) }}</v-tooltip></button>
      </div>

      <div class="for">
        <span>{{ who?.first }} {{ $t('champions.wants').toLowerCase() }} <b>{{ goal.title }}</b></span>
        <v-menu v-if="steps.length">
          <template #activator="{ props: menu }"><button v-bind="menu" type="button" class="bare for__step"><v-icon size="16">mdi-stairs</v-icon>{{ stepName ?? $t('champions.anyTime') }}<v-icon size="16">mdi-menu-down</v-icon><v-tooltip activator="parent" location="top">{{ $t('champions.helpsWith') }}</v-tooltip></button></template>
          <v-list density="compact">
            <v-list-item v-for="(s, i) in steps" :key="s.id" :title="s.name || $t('champions.step', { n: i + 1 })" :active="way.step === s.id" @click="save({ step: s.id })" />
            <v-list-item :title="$t('champions.anyTime')" :active="!stepName" @click="save({ step: null })" />
          </v-list>
        </v-menu>
      </div>

      <SharedNote icon="mdi-star-four-points" :text="way.why" :title="$t('champions.why')" :hint="$t('champions.clueWhyHint')" @save="save({ why: $event })" />
      <SharedNote icon="mdi-lightbulb-on-outline" :text="way.tells" :title="$t('champions.tells')" :hint="$t('champions.tellsHint')" @save="save({ tells: $event })" />

      <section>
        <h4><v-icon size="17">mdi-map-marker</v-icon>{{ $t('champions.found') }}</h4>
        <div class="things">
          <SharedThing v-if="way.place_id" :id="way.place_id" removable @remove="save({ place_id: null })" />
          <SharedThingPicker v-else icon="mdi-map-marker-plus" :label="$t('champions.pickPlace')" :types="['Location']" @pick="save({ place_id: $event })" />
        </div>
      </section>
      <section>
        <h4><v-icon size="17">mdi-link-variant</v-icon>{{ $t('champions.linked') }}</h4>
        <div class="things">
          <SharedThing v-for="id in linked" :id="id" :key="id" removable @remove="unlink(id)" />
          <span v-for="b in scenes" :key="`b${b.id}`" class="scene">
            <button type="button" class="bare" @click="sceneId = b.id"><v-icon size="18">mdi-movie-open</v-icon>{{ b.title }}</button>
            <button type="button" class="bare scene__x" :aria-label="$t('things.unlink', { name: b.title })" @click="save({ beats: way.beats!.filter(x => x !== b.id) })"><v-icon size="16">mdi-close</v-icon></button>
          </span>
          <SharedThingPicker :label="$t('champions.linkThing')" :not="linked" @pick="save({ links: [...(way.links ?? []), $event] })" />
          <SharedThingPicker icon="mdi-movie-open-plus" :label="$t('champions.linkScene')" :items="beats" :not="way.beats" @pick="save({ beats: [...(way.beats ?? []), $event] })" />
        </div>
      </section>

      <SharedNote icon="mdi-note-text" :text="way.notes" :title="$t('common.notes')" :hint="$t('champions.notesHint')" @save="save({ notes: $event })" />
    </article>
  </SharedSidePage>
</template>

<script setup lang="ts">
import RunScene from '~/components/dashboard/board/RunScene.vue'
import { WAY_KINDS, WAY_LOOKS, WAY_STATES, WAY_STATE_ICONS, type Way } from '~~/types/champions'

/** One clue, opened up in the side panel: why it matters, what it gives away, where it is and what it has to do with */
const world = useWorldStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()
const { champions } = useChampions()
const goal = computed(() => world.goals.find(g => g.id === world.clue?.goal) ?? null)
const way = computed(() => goal.value?.ways.find(w => w.id === world.clue?.way) ?? null)
const who = computed(() => champions.value.find(c => c.id === goal.value?.player_id))
const steps = computed(() => (goal.value ? world.pathOf(goal.value.player_id)?.steps ?? [] : []))
const stepName = computed(() => {
  const i = steps.value.findIndex(s => s.id === way.value?.step)
  return i < 0 ? null : steps.value[i]!.name || t('champions.step', { n: i + 1 })
})
const save = (patch: Partial<Way>) => {
  const now = way.value!
  return world.saveClue(goal.value!.id, now.id, patch).catch(() => snackbar.error(t('champions.saveFailed')))
}

const linked = computed(() => [...new Set([way.value?.entity_id, ...(way.value?.links ?? [])])].filter((id): id is number => !!id && !!story.entityById(id)))
const unlink = (id: number) => save({ links: (way.value!.links ?? []).filter(x => x !== id), ...(way.value!.entity_id === id ? { entity_id: null } : {}) })
const beats = computed(() => story.beats.map(b => ({ id: b.id, name: b.title })))
// Archived scenes stay on the clue: it was found there
const scenes = computed(() => (story.board?.beats ?? []).filter(b => way.value?.beats?.includes(b.id)))
const sceneId = ref<number | null>(null)
const scene = computed(() => scenes.value.find(b => b.id === sceneId.value) ?? null)
watch(() => world.clue, () => (sceneId.value = null))

const head = ref<HTMLTextAreaElement | null>(null)
const fit = () => {
  if (!head.value) return
  head.value.style.height = 'auto'
  head.value.style.height = `${head.value.scrollHeight}px`
}
watch(head, () => nextTick(fit))
function retitle(e: Event) {
  const box = e.target as HTMLTextAreaElement
  if (box.value.trim()) save({ text: box.value.trim() })
  else box.value = way.value!.text
}
</script>

<style scoped>
.page {
  display: grid;
  gap: 16px;
  padding: 14px 16px 32px;
}
.kind {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--k);
  cursor: pointer;
}
.title {
  display: block;
  width: 100%;
  padding: 4px 8px;
  margin-left: -8px;
  overflow: hidden;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
  resize: none;
  border-radius: 8px;
}
.title:hover,
.title:focus {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.states {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.states button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  font-size: 13.5px;
  cursor: pointer;
  border-radius: 17px;
  opacity: 0.75;
}
.states button:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.states .on {
  font-weight: 700;
  background: color-mix(in srgb, var(--k) 30%, transparent);
  opacity: 1;
}
.for {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  padding: 10px 12px;
  font-size: 14.5px;
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 11px;
}
.for__step {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 14px;
}
h4 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 7px;
  font-size: 14px;
}
h4 .v-icon {
  color: rgb(var(--v-theme-primary));
}
.things {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.scene {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  min-height: 38px;
  background: rgba(237, 181, 101, 0.16);
  border-radius: 11px;
}
.scene button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 11px;
  font-size: 13.5px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}
.scene .scene__x {
  padding: 4px 7px 4px 0;
  opacity: 0.5;
}
.scene .scene__x:hover {
  opacity: 1;
}
</style>
