<template>
  <div>
    <v-progress-linear v-if="store.loading && !store.quests.length" indeterminate class="mb-3" />

    <draggable :model-value="of('active')" item-key="id" group="quests" :animation="180" class="posters" @change="onChange('active', $event)">
      <template #item="{ element: q }: { element: Quest }">
        <QuestPoster :data-entry="`quest:${q.id}`" v-bind="lookOf(q)" :highlight="q.id === highlightId" @open="tabs.open('quest', q.id, q.name)" @status="setStatus(q, $event)" />
      </template>
    </draggable>
    <p v-if="!of('active').length && !store.loading" class="none">{{ $t(filtering ? 'quests.none' : 'quests.emptyBoard') }}</p>

    <!-- What isn't being played lies in closed piles; drop a poster on one to put it there -->
    <div class="piles">
      <draggable v-for="p in piles" :key="p.status" :model-value="onTop(p.quests)" item-key="id" :group="{ name: 'quests', pull: false }" :sort="false" class="pile" :class="{ 'pile--open': openPile === p.status }" :style="{ '--c': tone(p.color) }" role="button" tabindex="0" :aria-expanded="openPile === p.status" @click="openPile = openPile === p.status ? null : p.status" @keydown.enter="openPile = openPile === p.status ? null : p.status" @change="onChange(p.status, $event)">
        <template #item="{ element: q }: { element: Quest }">
          <i class="pile__card" :style="lookOf(q).image ? { backgroundImage: `url(/uploads/${lookOf(q).image})` } : {}" />
        </template>
        <template #footer>
          <span class="pile__name"><v-icon size="22">{{ p.icon }}</v-icon>{{ p.label }}<em>{{ p.quests.length }}</em><v-icon size="20">{{ openPile === p.status ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon></span>
        </template>
      </draggable>
      <v-btn v-if="archived" variant="text" size="small" prepend-icon="mdi-archive-outline" @click="archiveOpen = true">{{ $t('story.archive.title') }} {{ archived }}</v-btn>
    </div>
    <draggable v-if="openPile" :key="openPile" :model-value="of(openPile)" item-key="id" group="quests" :animation="180" class="posters posters--small" @change="onChange(openPile, $event)">
      <template #item="{ element: q }: { element: Quest }">
        <QuestPoster :data-entry="`quest:${q.id}`" v-bind="lookOf(q)" small :dim="openPile === 'failed'" :highlight="q.id === highlightId" @open="tabs.open('quest', q.id, q.name)" @status="setStatus(q, $event)" />
      </template>
    </draggable>
    <StoryArchiveDialog v-model="archiveOpen" />
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import QuestPoster from './Poster.vue'
import StoryArchiveDialog from '~/components/story/StoryArchiveDialog.vue'
import { QUEST_STATUSES, type Quest, type QuestStatus } from '~~/types/story'

/** The quests being played as posters, the rest in piles below. Drag to sort, or onto a pile. */
const props = defineProps<{ quests: Quest[], filtering?: boolean, highlightId?: number | null }>()
const store = useStoryBoardStore()
const tabs = useEntityTabsStore()
const looks = useStatusLooks()
const posterOf = useQuestPosters()
const tone = useThemeTone()

/** A quest on no storyline: a quiet pin, so every colored one says something */
const NO_LINE = '#8a94a0'
const sorted = computed(() => [...props.quests].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)))
const of = (status: QuestStatus) => sorted.value.filter(q => q.status === status)
const piles = computed(() => looks.quests.value.filter(s => s.key !== 'active').map(s => ({ ...s, status: s.key as QuestStatus, quests: of(s.key as QuestStatus) })).filter(p => p.quests.length))
/** The pile shows its pictures, not the backs without one */
const onTop = (list: Quest[]) => [...list].sort((a, b) => Number(!!lookOf(b).image) - Number(!!lookOf(a).image)).slice(0, 3)
const openPile = ref<QuestStatus | null>(null)
// A search or a link looks into the piles too
watch(() => [props.highlightId, props.filtering, store.quests.length], () => {
  const hit = props.quests.find(q => q.id === props.highlightId)
  if (hit && hit.status !== 'active') openPile.value = hit.status
  else if (props.filtering && !of('active').length) openPile.value = piles.value[0]?.status ?? null
}, { immediate: true })

const looksOf = computed(() => new Map(props.quests.map((q) => {
  const look = posterOf(q)
  return [q.id, {
    title: q.name,
    status: q.status,
    statuses: looks.quests.value,
    image: look.image,
    focus: look.focus,
    color: look.color ?? NO_LINE,
    star: q.importance === 'major',
    faces: look.givers,
    steps: q.objectives,
    line: look.line,
    reward: q.reward,
  }]
})))
const lookOf = (q: Quest) => looksOf.value.get(q.id)!

const setStatus = (q: Quest, status: string) => QUEST_STATUSES.includes(status as QuestStatus) && store.saveQuest(q.id, { status: status as QuestStatus })
async function onChange(status: QuestStatus, e: { added?: { element: Quest, newIndex: number }, moved?: { element: Quest, newIndex: number } }) {
  const hit = e.added ?? e.moved
  if (!hit) return
  const list = of(status).filter(q => q.id !== hit.element.id)
  list.splice(hit.newIndex, 0, hit.element)
  // The new order goes into the store first, so a redraw mid-save can't jump posters back
  const changed = list.map((q, i) => ({ quest: store.quests.find(x => x.id === q.id)!, i })).filter(({ quest, i }) => quest.status !== status || quest.sort_order !== i)
  for (const { quest, i } of changed) Object.assign(quest, { status, sort_order: i })
  await Promise.all(changed.map(({ quest, i }) => store.saveQuest(quest.id, { status, sort_order: i })))
}

const archived = computed(() => store.quests.filter(q => q.archived).length)
const archiveOpen = ref(false)
</script>

<style scoped>
.posters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 22px 18px;
  padding-top: 10px;
}
.posters--small {
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 20px 14px;
  margin-top: 22px;
}
.none {
  padding: 12px 0;
  opacity: 0.7;
}
.piles {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 46px;
  align-items: center;
  margin-top: 34px;
}
.pile {
  position: relative;
  display: flex;
  align-items: center;
  height: 74px;
  padding: 0 8px 0 132px;
  border-radius: 12px;
  cursor: pointer;
}
.pile__card {
  position: absolute;
  top: 2px;
  left: 8px;
  width: 104px;
  height: 70px;
  background: color-mix(in srgb, var(--c) 30%, rgb(var(--v-theme-surface))) center / cover;
  border: 2px solid rgb(var(--v-theme-background));
  border-radius: 11px;
}
.pile__card:nth-child(1) {
  z-index: 2;
}
.pile__card:nth-child(2) {
  z-index: 1;
  transform: rotate(6deg) translate(7px, 1px);
}
.pile__card:nth-child(3) {
  transform: rotate(-8deg) translate(-6px, 3px);
}
.pile__name {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 16px;
  font-weight: 700;
  color: color-mix(in srgb, var(--c) 78%, rgb(var(--v-theme-on-surface)));
}
.pile__name em {
  padding: 1px 10px;
  font-size: 14px;
  font-style: normal;
  background: color-mix(in srgb, var(--c) 22%, transparent);
  border-radius: 12px;
}
.pile:hover .pile__name em,
.pile--open .pile__name em {
  background: color-mix(in srgb, var(--c) 42%, transparent);
}
</style>
