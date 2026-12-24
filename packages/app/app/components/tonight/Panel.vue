<template>
  <Transition name="slide">
    <aside v-if="store.panel && title" class="tpanel" :style="{ '--tint': tint, 'right': `${tabs.panelOpen ? tabs.panelWidth : 0}px` }">
      <header class="tpanel__head" :class="{ 'tpanel__head--pic': !!picture }" :style="picture ? { backgroundImage: `url(/uploads/${picture})` } : {}">
        <h2><v-icon size="24">{{ icon }}</v-icon>{{ title }}</h2>
        <div class="tpanel__tools">
          <button v-if="place?.placeId" type="button" class="bare round" :aria-label="$t('tonight.places.open')" @click="tabs.open('location', place.placeId, title)"><v-icon size="18">mdi-map-marker</v-icon><v-tooltip activator="parent" location="bottom">{{ $t('tonight.places.open') }}</v-tooltip></button>
          <button type="button" class="bare round" :aria-label="$t('common.close')" @click="store.panel = null"><v-icon size="18">mdi-close</v-icon></button>
        </div>
      </header>

      <div class="tpanel__body">
        <template v-if="place && block">
          <template v-if="place.there.length">
            <h3>{{ $t('tonight.places.there') }}</h3>
            <div class="tpanel__faces"><TonightPerson v-for="p in place.there" :key="p.id" :person="p" :block-id="block.id" :place-id="place.placeId" :size="64" /></div>
          </template>
          <template v-if="place.connected.length">
            <h3>{{ $t('tonight.places.connected') }}</h3>
            <div class="tpanel__faces"><TonightPerson v-for="p in place.connected" :key="p.id" far :person="p" :block-id="block.id" :place-id="place.placeId" :why="look.whyOf(p)" /></div>
          </template>
          <h3>{{ $t('tonight.places.scenes') }}</h3>
          <TonightScene v-for="(b, i) in scenes" :key="b.id" :beat="b" :number="i + 1" :up-next="b.id === plan.upNext.value?.id" @played="play.played(b)" @take-off="play.takeOff(b)" @edit="editing = b" />
        </template>

        <template v-else-if="store.panel.kind === 'scenes'">
          <section v-for="b in store.lists" :key="b.id">
            <h3>{{ b.title ?? $t(`tonight.boxes.${boxLook(b).name}`) }}</h3>
            <TonightScenes :block="b" />
          </section>
        </template>

        <TonightBoxBody v-else-if="block" :block="block" />
      </div>
      <StoryBeatDialog :model-value="!!editing" :beat="editing" @update:model-value="editing = null" />
    </aside>
  </Transition>
  <v-snackbar v-model="play.undoOpen.value" :timeout="8000" location="bottom">
    {{ $t('tonight.scenes.off', { title: play.last.value?.title ?? '' }) }}
    <template #actions><v-btn color="primary" variant="text" @click="play.undo">{{ $t('story.run.undo') }}</v-btn></template>
  </v-snackbar>
</template>

<script setup lang="ts">
import StoryBeatDialog from '~/components/story/StoryBeatDialog.vue'
import { boxLook } from '~/utils/tonight'
import type { StoryBeat } from '~~/types/story'

/** Everything about one place, every scene in order, or a whole box, beside the page: nothing on it moves */
const store = useTonightStore()
const tabs = useEntityTabsStore()
const plan = useSessionPlan()
const play = usePlayScene()
const tone = useThemeTone()
const { t } = useI18n()

const block = computed(() => {
  const p = store.panel
  return p && p.kind !== 'scenes' ? store.blocks.find(b => b.id === p.block) : undefined
})
const { places } = useTonightPlaces(() => (store.panel?.kind === 'place' ? block.value : undefined))
const place = computed(() => (store.panel?.kind === 'place' ? places.value.find(p => p.key === (store.panel as { key: string }).key) : undefined))
const none = { key: '', placeId: null, around: false, scenes: [], there: [], connected: [], champions: [] }
const look = useTonightPlace(() => place.value ?? none)

const title = computed(() => {
  if (store.panel?.kind === 'scenes') return t('tonight.inOrder')
  if (store.panel?.kind === 'place') return place.value ? look.title.value : ''
  return block.value ? block.value.title ?? t(`tonight.boxes.${boxLook(block.value).name}`) : ''
})
const icon = computed(() => (place.value ? look.icon.value : store.panel?.kind === 'scenes' ? 'mdi-format-list-numbered' : block.value ? boxLook(block.value).icon : ''))
const tint = computed(() => tone(block.value?.color ?? (block.value ? boxLook(block.value).color : '#4f8fe0')))
const picture = computed(() => (place.value ? look.image.value : null))
// What's set right here comes before what only passes through
const scenes = computed(() => [...place.value?.scenes ?? []].sort((a, b) => Number(b.location_id === place.value!.placeId) - Number(a.location_id === place.value!.placeId)))
// The first one is open already
watch(() => place.value?.key, () => {
  const first = scenes.value[0]
  if (first && !store.openScenes.includes(first.id)) store.openScenes.push(first.id)
})

const editing = ref<StoryBeat | null>(null)
function onKey(e: KeyboardEvent) {
  // A dialog or menu on top closes first
  if (e.key === 'Escape' && store.panel && !document.querySelector('.v-overlay--active:not(.v-tooltip)')) store.panel = null
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  store.panel = null
})
</script>

<style scoped>
.tpanel {
  position: fixed;
  top: var(--v-layout-top, 64px);
  bottom: 0;
  z-index: 900;
  width: 520px;
  max-width: 100vw;
  overflow-y: auto;
  background: rgb(var(--v-theme-background));
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  box-shadow: -8px 0 24px rgba(0, 0, 0, 0.28);
}
.tpanel__head {
  position: relative;
  display: flex;
  align-items: flex-end;
  padding: 16px 100px 12px 18px;
  background-position: center 40%;
  background-size: cover;
  border-bottom: 3px solid var(--tint);
}
.tpanel__head--pic {
  height: 200px;
  color: #fff;
  box-shadow: inset 0 -110px 70px -30px rgba(12, 13, 20, 0.92);
}
.tpanel__head h2 {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 22px;
  line-height: 1.2;
}
.tpanel__head h2 .v-icon {
  color: var(--tint);
}
.tpanel__tools {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 6px;
}
.round {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  color: #fff;
  background: rgba(14, 15, 24, 0.72);
  border-radius: 50%;
}
.round:hover {
  background: rgba(14, 15, 24, 0.95);
}
.tpanel__body {
  padding: 6px 18px 40px;
}
.tpanel__body h3 {
  margin: 14px 0 8px;
  font-size: 15px;
  color: color-mix(in srgb, var(--tint) 65%, rgb(var(--v-theme-on-surface)));
}
.tpanel__faces {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 8px;
}
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.18s ease, opacity 0.18s;
}
.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateX(40px);
}
</style>
