<template>
  <div>
    <!-- The six abilities: what a check belongs to, and a filter -->
    <div class="abilities">
      <button
        v-for="a in ABILITIES"
        :key="a"
        type="button"
        class="bare ability"
        :class="{ 'ability--on': only === a, 'ability--off': only && only !== a }"
        :style="{ '--ab': tone(ABILITY_COLORS[a]) }"
        :aria-pressed="only === a"
        @click="only = only === a ? null : a"
      >
        <v-icon size="34">{{ ABILITY_ICONS[a] }}</v-icon>
        <strong>{{ a.toUpperCase() }}</strong>
        <span>{{ $t(`rules.abilities.${a}`) }}</span>
      </button>
    </div>

    <!-- Each check sits in its ability's color. Point at one for the short version, click to keep it open -->
    <TransitionGroup name="group" tag="div" class="groups">
      <section v-for="g in groups" :key="g.ability" class="group" :style="{ '--ab': tone(ABILITY_COLORS[g.ability]) }">
        <h2 class="group__head"><v-icon size="20">{{ ABILITY_ICONS[g.ability] }}</v-icon>{{ g.ability.toUpperCase() }}</h2>
        <div class="tiles">
          <v-menu
            v-for="c in g.checks"
            :key="c.key"
            :model-value="hovered === c.key || pinned === c.key"
            open-on-hover
            :open-on-click="false"
            :open-delay="150"
            :close-delay="120"
            persistent
            no-click-animation
            :close-on-content-click="false"
            location="bottom"
            offset="6"
            @update:model-value="hovered = $event ? c.key : hovered === c.key ? null : hovered"
          >
            <template #activator="{ props: menu }">
              <button v-bind="menu" type="button" class="bare tile" :class="{ 'tile--best': best.has(c.key), 'tile--dim': best.size && !best.has(c.key) }" @click="pin(c.key)">
                <v-icon size="30">{{ CHECK_ICONS[c.key] }}</v-icon>
                <span>{{ c.name }}</span>
              </button>
            </template>
            <div class="sheet" :style="{ '--ab': tone(ABILITY_COLORS[c.ability]) }">
              <div class="sheet__head">
                <v-icon size="22">{{ CHECK_ICONS[c.key] }}</v-icon><strong>{{ c.name }}</strong><span class="sheet__ab">{{ c.ability.toUpperCase() }}</span>
                <v-spacer />
                <v-btn v-if="editing !== c.key" icon="mdi-pencil" size="x-small" variant="text" :aria-label="$t('common.edit')" @click="edit(c)" />
              </div>
              <template v-if="editing === c.key">
                <v-textarea v-model="draft.when" :label="$t('rules.when')" rows="1" auto-grow density="compact" variant="outlined" hide-details class="my-2" />
                <v-textarea v-model="draft.examples" :label="$t('rules.examples')" rows="2" auto-grow density="compact" variant="outlined" hide-details />
                <div class="d-flex ga-1 mt-2">
                  <v-btn size="small" variant="text" @click="save(c.key, null)">{{ $t('rules.original') }}</v-btn>
                  <v-spacer />
                  <v-btn size="small" variant="text" @click="editing = null">{{ $t('common.cancel') }}</v-btn>
                  <v-btn size="small" variant="flat" color="primary" @click="save(c.key, draft)">{{ $t('common.save') }}</v-btn>
                </div>
              </template>
              <template v-else>
                <div class="sheet__when">{{ c.when }}</div>
                <div class="sheet__examples"><span v-for="(x, i) in examplesOf(c)" :key="i">{{ x }}</span></div>
              </template>
            </div>
          </v-menu>
        </div>
      </section>
    </TransitionGroup>
    <div v-if="search.trim() && !best.size" class="mt-3 text-medium-emphasis">{{ $t('rules.noMatch') }}</div>

    <!-- How hard is it? -->
    <div class="ladder">
      <span v-for="d in DCS" :key="d.dc" class="ladder__step" :style="{ '--dc': tone(d.color), '--h': `${8 + d.dc}px` }"><strong>DC {{ d.dc }}</strong>{{ $t(`rules.dc.${d.key}`) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ABILITIES, ABILITY_COLORS, DEFAULT_CHECKS, checkScore, type Ability, type CheckEdits, type CheckGuide } from '~~/types/checks'

/** Which roll is this? Pictures by ability; the search takes what a player is doing ("climb the wall"). */
const props = defineProps<{ search: string }>()
const campaign = useCampaignStore()
const tone = useThemeTone()

const ABILITY_ICONS: Record<Ability, string> = { str: 'mdi-arm-flex', dex: 'mdi-run-fast', con: 'mdi-heart-flash', int: 'mdi-brain', wis: 'mdi-owl', cha: 'mdi-drama-masks' }
const CHECK_ICONS: Record<string, string> = {
  'athletics': 'mdi-hiking', 'strength': 'mdi-weight-lifter', 'acrobatics': 'mdi-gymnastics', 'sleight-of-hand': 'mdi-cards-playing-outline', 'stealth': 'mdi-ninja',
  'tools': 'mdi-hammer-wrench', 'constitution': 'mdi-heart-pulse', 'arcana': 'mdi-magic-staff', 'history': 'mdi-script-text-outline', 'investigation': 'mdi-magnify',
  'nature': 'mdi-leaf', 'religion': 'mdi-hands-pray', 'animal-handling': 'mdi-horse-variant', 'insight': 'mdi-head-heart-outline', 'medicine': 'mdi-medical-bag',
  'perception': 'mdi-ear-hearing', 'survival': 'mdi-campfire', 'deception': 'mdi-incognito', 'intimidation': 'mdi-emoticon-angry-outline', 'performance': 'mdi-music', 'persuasion': 'mdi-handshake-outline',
}
const DCS = [
  { dc: 5, key: 'veryEasy', color: '#3fa777' }, { dc: 10, key: 'easy', color: '#8aa83f' }, { dc: 15, key: 'medium', color: '#d19a2a' },
  { dc: 20, key: 'hard', color: '#e5704b' }, { dc: 25, key: 'veryHard', color: '#d9534f' }, { dc: 30, key: 'impossible', color: '#a8324a' },
]

const only = ref<Ability | null>(null)
const edits = ref<CheckEdits>({})
watch(() => campaign.activeCampaignIdNumber, async (id) => {
  edits.value = id ? await $fetch<CheckEdits>('/api/checks', { query: { campaignId: id } }).catch(() => ({})) : {}
}, { immediate: true })

const checks = computed(() => DEFAULT_CHECKS.map(c => ({ ...c, ...edits.value[c.key] })))
const groups = computed(() => ABILITIES.filter(a => !only.value || a === only.value).map(ability => ({ ability, checks: checks.value.filter(c => c.ability === ability) })))
/** The checks that fit the search best; the others step back but stay where they are */
const best = computed(() => {
  const scored = checks.value.map(c => ({ key: c.key, n: checkScore(props.search, c) }))
  const top = Math.max(0, ...scored.map(s => s.n))
  return new Set(top ? scored.filter(s => s.n === top).map(s => s.key) : [])
})
const examplesOf = (c: CheckGuide) => c.examples.split(/(?<=[.!?])\s+/).map(x => x.replace(/\.$/, '')).filter(Boolean)

const hovered = ref<string | null>(null)
/** Clicked: stays open until you click somewhere else */
const pinned = ref<string | null>(null)
const editing = ref<string | null>(null)
const draft = ref({ when: '', examples: '' })
function pin(key: string) {
  editing.value = null
  pinned.value = pinned.value === key ? null : key
  hovered.value = pinned.value
}
function clickAway(e: MouseEvent) {
  // A half-written edit isn't thrown away by a stray click
  if (!editing.value && !(e.target as Element).closest('.sheet, .tile')) pinned.value = null
}
onMounted(() => document.addEventListener('click', clickAway))
onUnmounted(() => document.removeEventListener('click', clickAway))
function edit(c: CheckGuide) {
  draft.value = { when: c.when, examples: c.examples }
  pinned.value = c.key
  editing.value = c.key
}
async function save(key: string, change: { when: string, examples: string } | null) {
  const { [key]: _old, ...rest } = edits.value
  edits.value = await $fetch<CheckEdits>('/api/checks', { method: 'PUT', body: { campaignId: campaign.activeCampaignIdNumber, edits: change ? { ...rest, [key]: change } : rest } })
  editing.value = null
}
</script>

<style scoped>
.abilities {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 18px;
}
.ability {
  display: grid;
  grid-template: auto auto / auto 1fr;
  column-gap: 12px;
  align-items: center;
  padding: 10px 16px;
  text-align: left;
  cursor: pointer;
  border-radius: 14px;
  background: color-mix(in srgb, var(--ab) 14%, transparent);
  transition: background 0.2s, opacity 0.2s;
}
.ability .v-icon {
  grid-row: 1 / 3;
  color: var(--ab);
}
.ability strong {
  font-size: 22px;
  line-height: 1.15;
}
.ability span {
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  opacity: 0.75;
}
.ability:hover {
  background: color-mix(in srgb, var(--ab) 28%, transparent);
}
.ability--on,
.ability--on:hover {
  background: color-mix(in srgb, var(--ab) 45%, transparent);
}
.ability--off {
  opacity: 0.5;
}
.groups {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.group {
  padding: 10px 14px 14px;
  border-top: 3px solid var(--ab);
  border-radius: 4px 4px 12px 12px;
  background: rgba(var(--v-theme-on-surface), 0.035);
}
.group__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 15px;
  font-weight: 800;
  color: color-mix(in srgb, var(--ab) 75%, rgb(var(--v-theme-on-surface)));
}
.tiles {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 112px;
  height: 92px;
  padding: 6px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.15;
  text-align: center;
  cursor: pointer;
  border-radius: 12px;
  background: color-mix(in srgb, var(--ab) 9%, transparent);
  transition: background 0.2s, opacity 0.2s, transform 0.2s;
}
.tile .v-icon {
  color: rgba(var(--v-theme-on-surface), 0.7);
  transition: color 0.2s;
}
.tile:hover,
.tile:focus-visible,
.tile[aria-expanded='true'] {
  background: color-mix(in srgb, var(--ab) 30%, transparent);
}
.tile:hover .v-icon,
.tile[aria-expanded='true'] .v-icon,
.tile--best .v-icon {
  color: var(--ab);
}
.tile--best {
  background: color-mix(in srgb, var(--ab) 26%, transparent);
  box-shadow: inset 0 0 0 2px var(--ab);
  transform: scale(1.03);
}
.tile--dim {
  opacity: 0.35;
}
.sheet {
  width: 320px;
  padding: 10px 14px 14px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border: 1px solid color-mix(in srgb, var(--ab) 55%, transparent);
  border-top: 4px solid var(--ab);
  border-radius: 6px 6px 12px 12px;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
}
.sheet__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-size: 16px;
}
.sheet__head > .v-icon {
  color: var(--ab);
}
.sheet__ab {
  padding: 1px 9px;
  font-size: 12px;
  font-weight: 800;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ab) 30%, transparent);
}
.sheet__when {
  margin: 4px 0 10px;
}
.sheet__examples {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sheet__examples span {
  padding: 3px 10px;
  font-size: 13px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--ab) 14%, transparent);
}
.ladder {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  margin-top: 22px;
}
.ladder__step {
  flex: 1;
  max-width: 190px;
  padding-top: 5px;
  font-size: 13px;
  border-top: var(--h) solid color-mix(in srgb, var(--dc) 70%, transparent);
  border-radius: 6px 6px 0 0;
}
.ladder__step strong {
  margin-right: 6px;
}
.group-move,
.group-enter-active {
  transition: all 0.25s;
}
.group-enter-from {
  opacity: 0;
}
@media (max-width: 1100px) {
  .abilities {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
