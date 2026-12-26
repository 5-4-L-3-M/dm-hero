<template>
  <section v-if="always || links.length" class="leads" :aria-label="$t('story.leads.title')">
    <header class="leads__head">
      <v-icon size="18">mdi-arrow-decision-outline</v-icon><b>{{ $t('story.leads.title') }}</b>
      <v-menu v-model="adding" :close-on-content-click="false" location="bottom start" @update:model-value="search = ''">
        <template #activator="{ props: menu }">
          <button v-bind="menu" type="button" class="bare leads__add" :aria-label="$t('story.leads.add')"><v-icon size="18">mdi-plus</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.leads.add') }}</v-tooltip></button>
        </template>
        <v-card width="340" border elevation="8">
          <v-text-field v-model="search" density="compact" variant="plain" prepend-inner-icon="mdi-magnify" hide-details autofocus class="px-3" :placeholder="$t('story.leads.search')" />
          <v-list density="compact" max-height="300" class="py-1">
            <v-list-item v-for="x in matches" :key="`${x.kind}-${x.id}`" :title="x.title" @click="link(x)">
              <template #prepend><v-icon size="18" class="mr-3" :color="x.color">{{ x.icon }}</v-icon></template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-menu>
    </header>

    <div v-for="l in links" :key="l.edge.id" class="lead" :class="{ 'lead--back': l.back }">
      <button type="button" class="bare lead__way" :disabled="l.back" :aria-label="wayOf(l)" @click="store.updateMapEdge(l.edge.id, { kind: l.edge.kind === 'leads' ? 'related' : 'leads' })">
        <v-icon size="18">{{ l.edge.kind === 'related' ? 'mdi-link-variant' : l.back ? 'mdi-arrow-left' : 'mdi-arrow-right' }}</v-icon>
        <v-tooltip activator="parent" location="top">{{ wayOf(l) }}</v-tooltip>
      </button>
      <button type="button" class="bare lead__open" :aria-expanded="opened === l.edge.id" @click="opened = opened === l.edge.id ? null : l.edge.id">
        <v-icon size="17" :style="{ color: l.to.color }">{{ l.to.icon }}</v-icon><span>{{ l.to.title }}</span>
      </button>
      <input class="bare lead__if" :class="{ 'lead__if--empty': !l.edge.label }" :value="l.edge.label ?? ''" :size="Math.max(8, Math.min(34, (l.edge.label ?? '').length + 1))" maxlength="120" :placeholder="$t('story.leads.when')" :aria-label="$t('story.leads.when')" @change="store.updateMapEdge(l.edge.id, { label: ($event.target as HTMLInputElement).value.trim() || null })" @keydown.enter="($event.target as HTMLInputElement).blur()" />
      <button type="button" class="bare lead__drop" :aria-label="$t('story.leads.remove')" @click="store.removeMapEdge(l.edge.id)"><v-icon size="16">mdi-close</v-icon><v-tooltip activator="parent" location="top">{{ $t('story.leads.remove') }}</v-tooltip></button>
      <!-- A quick read without leaving the scene -->
      <SharedFormattedText v-if="opened === l.edge.id" :text="l.to.text || $t('story.beat.noDetails')" class="lead__text" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { BEAT_KIND_COLORS, BEAT_KIND_ICONS, type MapNodeKind, type StoryMapEdge } from '~~/types/story'

/** Where a scene, story or quest can go next, what has to happen for it, and what it comes from. */
const props = defineProps<{ kind: MapNodeKind, id: number, /** Also when nothing is linked yet, so a first link can be added */ always?: boolean }>()
const store = useStoryBoardStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()

interface Thing { kind: MapNodeKind, id: number, title: string, icon: string, color: string, text: string }
interface Link { edge: StoryMapEdge, back: boolean, to: Thing }
const opened = ref<number | null>(null)
const adding = ref(false)
const search = ref('')

const things = computed<Thing[]>(() => [
  ...store.beats.map(b => ({ kind: 'beat' as const, id: b.id, title: b.title, icon: BEAT_KIND_ICONS[b.kind], color: tone(BEAT_KIND_COLORS[b.kind]), text: b.body ?? '' })),
  ...store.clusters.map(c => ({ kind: 'cluster' as const, id: c.id, title: c.title, icon: 'mdi-image-outline', color: tone('#d4a574'), text: c.notes ?? '' })),
  ...store.quests.map(q => ({ kind: 'quest' as const, id: q.id, title: q.name, icon: 'mdi-script-text', color: tone('#d19a2a'), text: q.description ?? '' })),
])
const nodeOf = (kind: MapNodeKind, id: number) => store.map.nodes.find(n => n.kind === kind && n.ref_id === id)
const links = computed<Link[]>(() => {
  const me = nodeOf(props.kind, props.id)?.id
  if (!me) return []
  return store.map.edges
    .filter(e => e.from_node === me || e.to_node === me)
    .flatMap((edge) => {
      const other = store.map.nodes.find(n => n.id === (edge.from_node === me ? edge.to_node : edge.from_node))
      const to = other && things.value.find(x => x.kind === other.kind && x.id === other.ref_id)
      return to ? [{ edge, back: edge.from_node !== me && edge.kind === 'leads', to }] : []
    })
    .sort((a, b) => Number(a.back) - Number(b.back) || Number(a.edge.kind === 'related') - Number(b.edge.kind === 'related'))
})
const wayOf = (l: Link) => t(`story.leads.${l.edge.kind === 'related' ? 'related' : l.back ? 'from' : 'to'}`)
const matches = computed(() => {
  const find = search.value.trim().toLowerCase()
  const has = new Set(links.value.map(l => `${l.to.kind}-${l.to.id}`)).add(`${props.kind}-${props.id}`)
  return things.value.filter(x => !has.has(`${x.kind}-${x.id}`) && x.title.toLowerCase().includes(find)).slice(0, 40)
})
async function link(x: Thing) {
  adding.value = false
  try {
    const from = nodeOf(props.kind, props.id) ?? await store.addMapNode(props.kind, props.id, 0, 0)
    const to = nodeOf(x.kind, x.id) ?? await store.addMapNode(x.kind, x.id, 0, 0)
    await store.addMapEdge(from.id, to.id)
  }
  catch {
    snackbar.error(t('story.leads.failed'))
  }
}
</script>

<style scoped>
.leads {
  margin: 12px 0;
}
.leads__head {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 4px;
  font-size: 14px;
  color: rgb(var(--v-theme-primary));
}
.leads__add,
.lead__way,
.lead__drop {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  cursor: pointer;
}
.leads__add:hover,
.lead__way:not(:disabled):hover,
.lead__drop:hover {
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.lead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  border-radius: 9px;
}
.lead:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.lead--back {
  opacity: 0.75;
}
.lead__way:disabled {
  cursor: default;
}
.lead__open {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding: 4px 0;
  font-size: 14.5px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}
.lead__open:hover span {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.lead__if {
  max-width: 100%;
  height: 24px;
  padding: 0 10px;
  font-size: 13px;
  font-weight: 600;
  border-radius: 12px;
  color: #edb565;
  background: rgba(237, 181, 101, 0.16);
}
.v-theme--light .lead__if {
  color: #8a5a10;
}
.lead__if--empty:not(:focus) {
  background: none;
}
.lead__if--empty:not(:focus),
.lead__drop {
  opacity: 0;
}
.lead:hover .lead__if,
.lead:hover .lead__drop,
.lead__drop:focus-visible {
  opacity: 0.85;
}
.lead__drop {
  margin-left: auto;
}
.lead__text {
  flex-basis: 100%;
  padding: 2px 10px 10px 34px;
  font-size: 14px;
}
@media (hover: none) {
  .lead__if,
  .lead__drop {
    opacity: 0.75 !important;
  }
}
</style>
