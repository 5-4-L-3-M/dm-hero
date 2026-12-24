<template>
  <v-container fluid>
    <UiPageHeader :title="$t('nav.champions')" icon="mdi-shield-crown">
      <template #actions>
        <v-btn-toggle v-model="tab" mandatory density="compact" variant="outlined" divided>
          <v-btn value="champions" prepend-icon="mdi-account-star">{{ $t('champions.tabs.champions') }}</v-btn>
          <v-btn value="gods" prepend-icon="mdi-creation">{{ $t('champions.tabs.gods') }}</v-btn>
        </v-btn-toggle>
      </template>
    </UiPageHeader>
    <v-progress-linear v-if="!world.loaded" indeterminate class="mb-3" />

    <GodsCards v-else-if="tab === 'gods'" />

    <template v-else-if="who">
      <!-- Everyone at a glance: face, god, how far along, what's coming -->
      <div class="row">
        <button v-for="c in champions" :key="c.id" type="button" class="bare pick" :class="{ 'pick--on': c.id === who.id }" :style="{ '--pc': c.color }" :aria-pressed="c.id === who.id" @click="router.replace({ query: { ...route.query, who: c.id } })">
          <StoryFace :entity="c" :size="46" />
          <span class="pick__name">
            {{ c.first }}
            <small class="pick__plan" :class="{ 'pick__plan--none': spotlight.get(c.id)?.nothing }">{{ spotlight.get(c.id)?.plan }}</small>
            <span class="pick__dots"><i v-for="(s, i) in world.pathOf(c.id)?.steps" :key="i" :class="{ on: i < world.pathOf(c.id)!.at }" :style="{ '--god': tone(world.godOf(world.pathOf(c.id)!.god_id)?.color ?? '#8a8f98') }" /></span>
          </span>
          <GodsSymbol v-if="world.pathOf(c.id)?.god_id" :god="world.godOf(world.pathOf(c.id)!.god_id)" :size="30" lit />
        </button>
      </div>

      <div :key="who.id" class="one">
        <!-- Their god and the road back -->
        <section class="box" :style="{ '--god': god ? tone(god.color) : 'rgb(var(--v-theme-primary))' }">
          <header class="box__head">
            <v-menu>
              <template #activator="{ props: menu }">
                <button v-bind="menu" type="button" class="bare god">
                  <GodsSymbol :god="god" :size="46" :lit="!!god" />
                  <span>{{ god?.name ?? $t('champions.noGod') }}</span><v-icon size="18">mdi-menu-down</v-icon>
                </button>
              </template>
              <v-list density="compact">
                <v-list-item v-for="g in world.gods" :key="g.id" :title="g.name" :active="g.id === god?.id" @click="save({ god_id: g.id })">
                  <template #prepend><GodsSymbol :god="g" :size="28" lit class="mr-3" /></template>
                </v-list-item>
                <v-list-item v-if="god" prepend-icon="mdi-close" :title="$t('champions.none')" @click="save({ god_id: null })" />
                <v-list-item prepend-icon="mdi-plus" :title="$t('gods.add')" @click="tab = 'gods'" />
              </v-list>
            </v-menu>
            <button v-if="god" type="button" class="bare veiled" :aria-pressed="!!path?.covered" @click="save({ covered: !path?.covered })">
              <v-icon size="17">{{ path?.covered ? 'mdi-eye-off' : 'mdi-eye' }}</v-icon>{{ path?.covered ? $t('champions.covered') : $t('champions.known') }}
            </button>
            <v-spacer />
            <v-btn v-if="path?.steps.length" size="small" variant="text" :prepend-icon="editing ? 'mdi-check' : 'mdi-pencil'" @click="editing = !editing">{{ editing ? $t('champions.done') : $t('champions.editSteps') }}</v-btn>
          </header>
          <ChampionsTrack v-if="path?.steps.length || editing" :path="path!" :editing="editing" class="mb-4" />
          <div v-else class="d-flex align-center flex-wrap ga-3">
            <v-btn variant="tonal" prepend-icon="mdi-shoe-print" @click="start">{{ $t('champions.start') }}</v-btn>
            <span class="text-medium-emphasis">{{ $t('champions.startHint') }}</span>
          </div>
          <ChampionsLoud v-if="path && !editing" :path="path" />
        </section>

        <section class="box">
          <header class="box__head">
            <v-icon size="22" color="primary">mdi-sign-direction</v-icon><h2>{{ $t('champions.goals') }}</h2>
            <v-spacer />
            <v-btn v-if="book" size="small" :variant="here ? 'flat' : 'text'" :color="here ? 'primary' : undefined" prepend-icon="mdi-map-marker" :aria-pressed="here" @click="here = !here">{{ $t('champions.only') }}</v-btn>
          </header>
          <ChampionsGoals :player-id="who.id" :here="here" />
        </section>
      </div>
    </template>

    <div v-else class="text-center text-medium-emphasis py-12">{{ $t('champions.empty') }}</div>
  </v-container>
</template>

<script setup lang="ts">
import type { ChampionPath } from '~~/types/champions'

/** Each champion with their god, the road back to them, and the ways to reach what they're after */
const route = useRoute()
const router = useRouter()
const world = useWorldStore()
const story = useStoryBoardStore()
const tonight = useTonightStore()
const soon = useSpotlight()
const spotlight = computed(() => new Map(soon.value.map(c => [c.id, c])))
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const tone = useThemeTone()
const { t } = useI18n()
const { champions } = useChampions()
const { book } = useChampionPlace()
onMounted(() => watch(() => campaign.activeCampaignIdNumber, (id) => {
  world.load(id)
  story.load(id)
  tonight.load(id)
}, { immediate: true }))

const tab = computed({
  get: () => (route.query.tab === 'gods' ? 'gods' : 'champions'),
  set: v => router.replace({ query: { ...route.query, tab: v === 'gods' ? v : undefined } }),
})
const who = computed(() => champions.value.find(c => c.id === Number(route.query.who)) ?? champions.value[0] ?? null)
const path = computed(() => (who.value ? world.pathOf(who.value.id) : null))
const god = computed(() => world.godOf(path.value?.god_id))
const here = ref(false)
const editing = ref(false)
watch(() => who.value?.id, () => (editing.value = false))

const save = (patch: Partial<ChampionPath>) => world.savePath(who.value!.id, patch).catch(() => snackbar.error(t('champions.saveFailed')))
/** Five empty steps and the last one: louder along the way, for the DM to name */
async function start() {
  await save({ steps: [0, 1, 1, 2, 2, 3].map((loud, i) => ({ name: i === 5 ? t('champions.last') : '', loud })), at: 0 })
  editing.value = true
}
</script>

<style scoped>
.row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 8px;
  margin-bottom: 16px;
}
.pick {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  border-radius: 12px;
  text-align: left;
  border: 2px solid transparent;
  background: color-mix(in srgb, var(--pc) 9%, transparent);
  cursor: pointer;
}
.pick:hover {
  background: color-mix(in srgb, var(--pc) 18%, transparent);
}
.pick--on {
  border-color: var(--pc);
}
.pick__name {
  flex: 1;
  min-width: 0;
  font-weight: 700;
}
.pick__plan {
  display: block;
  font-size: 12.5px;
  font-weight: 500;
  opacity: 0.75;
}
.pick__plan--none {
  color: #e9b949;
  opacity: 1;
}
.pick__dots {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-height: 9px;
}
.pick__dots i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1.5px solid var(--god);
}
.pick__dots .on {
  background: var(--god);
}
.one {
  display: grid;
  gap: 16px;
  max-width: 1200px;
}
.box {
  padding: 14px 18px 16px;
  border-radius: 14px;
  background: rgb(var(--v-theme-surface));
}
.box__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.box__head h2 {
  font-size: 18px;
}
.god {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 3px 10px 3px 3px;
  font-size: 20px;
  font-weight: 700;
  border-radius: 26px;
  cursor: pointer;
}
.god:hover {
  background: color-mix(in srgb, var(--god) 16%, transparent);
}
.veiled {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  font-size: 13px;
  border-radius: 12px;
  background: rgba(var(--v-theme-on-surface), 0.07);
  cursor: pointer;
}
.veiled:hover {
  background: rgba(var(--v-theme-on-surface), 0.14);
}
</style>
