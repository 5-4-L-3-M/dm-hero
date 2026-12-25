<template>
  <div class="rb">
    <div class="rb__bar">
      <button v-for="s in SECTIONS" :key="s.type" type="button" class="bare tab" :class="{ 'tab--on': section === s.type }" :aria-pressed="section === s.type" @click="section = s.type; openId = null">
        <v-icon size="17">{{ s.icon }}</v-icon>{{ $t(`reputation.sections.${s.label}`) }}
      </button>
      <v-spacer />
      <v-btn v-if="!search" :icon="searching ? 'mdi-close' : 'mdi-magnify'" size="small" variant="text" :aria-label="$t('common.search')" @click="searching = !searching; q = ''" />
      <v-menu v-model="adding" :close-on-content-click="false" location="bottom end">
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-plus" size="small" variant="flat" color="primary" rounded="lg" :title="$t('reputation.track')" :aria-label="$t('reputation.track')" />
        </template>
        <v-card width="300" border elevation="8" class="pa-3">
          <v-autocomplete :model-value="null" :items="addable" item-title="name" item-value="id" :label="$t('reputation.track')" variant="outlined" density="compact" hide-details autofocus @update:model-value="track" />
        </v-card>
      </v-menu>
    </div>
    <v-text-field v-if="searching" v-model="q" autofocus :placeholder="$t('common.search')" variant="outlined" density="compact" hide-details class="mb-3" @keydown.esc.stop="searching = false; q = ''" />

    <!-- Whose standing: everyone's, or one champion's -->
    <div class="who" role="group">
      <button v-for="p in whose" :key="p.id" type="button" class="bare who__one" :class="{ 'who__one--on': who === p.id }" :aria-pressed="who === p.id" @click="who = p.id">
        <span class="who__pic"><img v-if="p.image" :src="`/uploads/${p.image}`" alt="" /><v-icon v-else size="22">{{ p.id ? 'mdi-account' : 'mdi-account-group' }}</v-icon></span>
        {{ p.name }}
      </button>
    </div>

    <template v-for="g in groups" :key="g.side">
      <h4 v-if="g.rows.length" class="head" :style="{ color: g.color }">
        <v-icon size="19">{{ g.icon }}</v-icon>{{ $t(who ? `reputation.groups.${g.side}With` : `reputation.groups.${g.side}`, { name: whoName }) }}<small>{{ g.rows.length }}</small>
      </h4>
      <!-- Nobody minds either way: just faces, until you click one -->
      <template v-if="g.side === 'none' || g.side === 'dead'">
        <RepPerson v-if="g.rows.some(r => r.id === openId)" :row="g.rows.find(r => r.id === openId)!" open :player-id="who" class="mb-2" @toggle="openId = null" />
        <div v-if="g.rows.length" class="faces">
          <button v-for="r in g.rows.filter(r => r.id !== openId)" :key="r.id" type="button" class="bare small" @click="openId = r.id" @pointerenter="peek(r, $event)" @pointerleave="hover.out()">
            <v-icon v-if="r.lean && !r.dead" size="15" class="small__lean" :style="{ color: tone(r.lean.up ? '#78c257' : '#e2963c') }" :title="$t(r.lean.up ? 'reputation.leanUp' : 'reputation.leanDown', { name: r.lean.name ? firstName(r.lean.name) : $t('reputation.partyInline') })">{{ r.lean.up ? 'mdi-arrow-up-bold' : 'mdi-arrow-down-bold' }}</v-icon>
            <span class="small__pic" :class="{ 'small__pic--dead': r.dead }" :style="{ '--tier': colorOf(r.tier) }"><img v-if="r.image" :src="`/uploads/${r.image}`" alt="" loading="lazy" /><b v-else>{{ plain(r.name)[0] }}</b></span>
            <span class="small__name">{{ section === 'NPC' ? firstName(r.name) : r.name }}</span>
          </button>
        </div>
      </template>
      <div v-else-if="g.rows.length" class="rows">
        <RepPerson v-for="r in g.rows" :id="`rep-${r.id}`" :key="r.id" :row="r" :open="openId === r.id" :player-id="who" @toggle="openId = openId === r.id ? null : r.id" />
      </div>
    </template>
    <p v-if="!all.length" class="text-medium-emphasis text-center py-6">{{ needle ? $t('dashboardBoards.cards.reputation.noMatch') : who ? $t('reputation.emptyWith', { name: whoName }) : $t(`reputation.empty.${section}`) }}</p>
  </div>
</template>

<script setup lang="ts">
import RepPerson from './RepPerson.vue'
import type { RepRowData } from '~/composables/useRepBoard'
import { toPreviewType } from '~/stores/entityTabs'
import { firstName } from '~~/types/names'
import type { RepSubjectType } from '~~/types/reputation'

/** Who likes the party and who doesn't: one row each, opened for the party's bar and every champion's. */
const props = defineProps<{ /** Opened from the outside */ focus?: number | null, /** The frame around it has its own search field */ search?: { q: string } | null }>()
const rep = useReputationStore()
const story = useStoryBoardStore()
const party = usePartyStore()
const hover = useHoverCardStore()
const tone = useThemeTone()
const { rows, colorOf } = useRepBoard()

const SECTIONS = [
  { type: 'NPC', label: 'people', icon: 'mdi-account' },
  { type: 'Faction', label: 'factions', icon: 'mdi-shield' },
  { type: 'Location', label: 'places', icon: 'mdi-map-marker' },
] as const
const focused = rep.tracks.find(t => t.subject_id === props.focus)
const section = ref<RepSubjectType>(focused?.subject_type ?? 'NPC')
const openId = ref<number | null>(props.focus ?? null)
const who = ref(0)
watch(who, () => {
  openId.value = null
})
onMounted(() => {
  if (openId.value) document.getElementById(`rep-${openId.value}`)?.scrollIntoView({ block: 'center' })
})

const { t } = useI18n()
const whose = computed(() => {
  const at = (id: number) => (party.party.findIndex(p => p.id === id) + 1) || 99
  return [{ id: 0, name: t('reputation.everyone'), image: null as string | null }, ...[...story.players].sort((a, b) => at(a.id) - at(b.id)).map(p => ({ id: p.id, name: firstName(p.name), image: p.image_url ?? null }))]
})
const whoName = computed(() => whose.value.find(p => p.id === who.value)?.name ?? '')

const searching = ref(false)
const q = ref('')
const needle = computed(() => (props.search?.q ?? q.value).toLowerCase().trim())
const all = computed(() => rows(section.value, who.value).filter(r => !needle.value || r.name.toLowerCase().includes(needle.value)))
const groups = computed(() => [
  { side: 'good', icon: 'mdi-emoticon-happy-outline', color: tone('#78c257'), rows: all.value.filter(r => !r.dead && r.side === 'good') },
  { side: 'bad', icon: 'mdi-emoticon-sad-outline', color: tone('#e2963c'), rows: all.value.filter(r => !r.dead && r.side === 'bad') },
  { side: 'none', icon: 'mdi-emoticon-neutral-outline', color: 'rgba(var(--v-theme-on-surface), 0.7)', rows: all.value.filter(r => !r.dead && r.side === 'none') },
  { side: 'dead', icon: 'mdi-skull-outline', color: 'rgba(var(--v-theme-on-surface), 0.7)', rows: all.value.filter(r => r.dead) },
])
const plain = (name: string) => name.replace(/^The\s+/i, '')
function peek(r: RepRowData, e: PointerEvent) {
  const kind = toPreviewType(r.type)
  if (kind) hover.over(kind, r.id, e.currentTarget as HTMLElement)
}

// Someone not listed yet: a smaller place, a person they haven't met
const adding = ref(false)
const addable = computed(() => {
  const shown = new Set(rows(section.value).map(r => r.id))
  return (section.value === 'Location' ? story.locations : story.entities.filter(e => e.type === section.value)).filter(e => !shown.has(e.id))
})
async function track(id: number | null) {
  if (!id) return
  adding.value = false
  who.value = 0
  await rep.addTrack(id)
  openId.value = id
}
</script>

<style scoped>
.rb__bar {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 12px;
}
.tab {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  font-size: 0.875rem;
  font-weight: 600;
  opacity: 0.7;
}
.tab:hover {
  opacity: 1;
}
.tab--on {
  opacity: 1;
  background: rgba(var(--v-theme-on-surface), 0.1);
}
.who {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
}
.who__one {
  display: grid;
  justify-items: center;
  gap: 5px;
  min-width: 62px;
  padding: 4px 2px;
  font-size: 0.75rem;
  opacity: 0.6;
}
.who__one:hover {
  opacity: 0.9;
}
.who__one--on {
  font-weight: 700;
  opacity: 1;
}
.who__pic,
.small__pic {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), 0.09);
}
.who__one--on .who__pic {
  outline: 2.5px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}
.who__pic img,
.small__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
.head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 18px 0 8px;
  font-size: 0.9375rem;
}
.head small {
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), 0.55);
}
.rows {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
  gap: 8px;
}
.faces {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
  gap: 10px 4px;
}
.small {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: start;
  gap: 5px;
  min-width: 0;
  padding: 5px 2px;
  border-radius: 10px;
  font-size: 0.75rem;
  line-height: 1.2;
}
.small:hover,
.small:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.small__lean {
  position: absolute;
  top: 36px;
  left: calc(50% + 10px);
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
}
.small__pic {
  width: 48px;
  height: 48px;
  border: 2px solid var(--tier);
}
.small__pic--dead img {
  filter: grayscale(1);
}
.small__name {
  max-width: 100%;
  text-align: center;
  overflow-wrap: anywhere;
}
</style>
