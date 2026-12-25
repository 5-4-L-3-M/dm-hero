<template>
  <v-navigation-drawer
    :model-value="modelValue"
    :rail="rail"
    :permanent="!phone"
    :temporary="phone"
    :class="{ 'nav-rail': rail }"
    @click="openFrom"
    @update:model-value="$emit('update:model-value', $event)"
  >
    <!-- Fixed top: app title + active campaign -->
    <template #prepend>
      <v-list-item
        prepend-icon="mdi-dice-d20"
        :title="rail ? '' : 'DM Hero'"
        :aria-label="rail ? $t('nav.openMenu') : undefined"
        nav
        v-on="rail ? { click: () => $emit('update:rail', false) } : {}"
      >
        <LayoutRailTip v-if="rail" :text="$t('nav.openMenu')" />
        <template v-if="!rail" #append>
          <v-btn
            icon="mdi-chevron-left"
            variant="text"
            @click.stop="$emit('update:rail', true)"
          />
        </template>
      </v-list-item>

      <v-divider />

      <!-- Active Campaign Display -->
      <v-list-item
        v-if="activeCampaignName && !rail"
        prepend-icon="mdi-sword-cross"
        :title="activeCampaignName || ''"
        :subtitle="$t('nav.activeCampaign')"
        class="mb-2"
        @click="router.push('/campaigns')"
      />

      <!-- No campaign yet: the only thing that makes sense is picking one -->
      <v-list-item
        v-if="!hasActiveCampaign"
        prepend-icon="mdi-sword-cross"
        :title="rail ? '' : $t('nav.chooseCampaign')"
        :subtitle="rail ? undefined : $t('nav.chooseCampaignHint')"
        class="mb-2"
        color="primary"
        active
        @click="router.push('/campaigns')"
      >
        <LayoutRailTip v-if="rail" :text="$t('nav.chooseCampaign')" />
      </v-list-item>

      <v-divider v-if="(activeCampaignName || !hasActiveCampaign) && !rail" />
    </template>

    <!-- Scrollable middle: nav items in the DM's own order (with dividers).
         "Arrange navigation" switches to the editor (sidebar only). -->
    <LayoutNavigationEditor v-if="editing && !rail" @done="editing = false" />
    <v-list v-else density="compact" nav>
      <v-list-item
        prepend-icon="mdi-view-dashboard"
        :title="$t('nav.dashboard')"
        value="home"
        to="/"
      >
        <LayoutRailTip v-if="rail" :text="$t('nav.dashboard')" />
      </v-list-item>
      <template v-for="{ entry, section, hidden } in rows" :key="entry">
        <v-divider v-if="isNavDivider(entry) || (section && rail)" v-show="!hidden" class="my-1" />
        <!-- A section heading: click to fold it away -->
        <button
          v-else-if="section"
          type="button"
          class="bare nav-section"
          :style="{ '--sec': sectionColor(section.id) }"
          :aria-expanded="!folded.includes(section.id)"
          @click.stop="toggleSection(section.id)"
        >
          <span class="nav-section__name">{{ sectionName(section) }}</span>
          <v-icon size="18">{{ folded.includes(section.id) ? 'mdi-chevron-right' : 'mdi-chevron-down' }}</v-icon>
        </button>
        <v-list-item
          v-else-if="isNavKey(entry)"
          v-show="!hidden || isHere(entry) || (entry === 'encounters' && hasCombatActive)"
          :prepend-icon="NAV_ITEMS[entry].icon(music)"
          :title="$t(NAV_ITEMS[entry].title)"
          :value="entry"
          :disabled="NAV_ITEMS[entry].needsCampaign && !hasActiveCampaign"
          :to="NAV_ITEMS[entry].to"
          :active="entry === 'search' ? isSearchActive : undefined"
          :class="{ 'encounter-active': entry === 'encounters' && hasCombatActive, 'music-active': entry === 'music' && music.isPlaying.value }"
          @click="entry === 'search' && $emit('search-click')"
        >
          <LayoutRailTip v-if="rail" :text="$t(NAV_ITEMS[entry].title)" />
          <!-- Mini transport while a track is loaded (not in rail mode – no room) -->
          <template v-if="entry === 'music' && music.currentTrack.value && !rail" #append>
            <div class="d-flex align-center music-nav-controls">
              <v-btn icon size="x-small" variant="text" :title="$t('music.previous')" @click.stop.prevent="music.prev()">
                <v-icon icon="mdi-skip-previous" size="small" />
              </v-btn>
              <v-btn icon size="x-small" variant="text" :title="music.isPlaying.value ? $t('music.pause') : $t('music.play')" @click.stop.prevent="music.togglePlay()">
                <v-icon :icon="music.isPlaying.value ? 'mdi-pause' : 'mdi-play'" size="small" />
              </v-btn>
              <v-btn icon size="x-small" variant="text" :title="$t('music.next')" @click.stop.prevent="music.next()">
                <v-icon icon="mdi-skip-next" size="small" />
              </v-btn>
            </div>
          </template>
          <template v-else-if="entry === 'notes' && notesStore.pendingCount > 0 && !rail" #append>
            <v-badge :content="notesStore.pendingCount" color="primary" inline />
          </template>
          <template v-else-if="entry === 'gameTable' && isNew('gameTable') && !rail" #append>
            <v-chip size="x-small" color="primary" variant="flat">
              {{ $t('common.new') }}
            </v-chip>
          </template>
        </v-list-item>
      </template>
    </v-list>

    <template #append>
      <!-- Update Banner -->
      <LayoutUpdateBanner :rail="rail" />

      <v-divider />
      <v-list density="compact" nav>
        <v-list-item
          v-if="!rail && !editing"
          prepend-icon="mdi-format-list-bulleted-square"
          :title="$t('nav.arrange.button')"
          @click.stop="startEditing"
        />
        <v-list-item
          prepend-icon="mdi-database"
          :title="rail ? '' : $t('nav.referenceData')"
          to="/reference-data"
        >
          <LayoutRailTip v-if="rail" :text="$t('nav.referenceData')" />
        </v-list-item>
        <v-list-item
          prepend-icon="mdi-brush"
          :title="rail ? '' : $t('customize.title')"
          to="/customize"
        >
          <LayoutRailTip v-if="rail" :text="$t('customize.title')" />
        </v-list-item>
        <v-list-item
          prepend-icon="mdi-cog"
          :title="rail ? '' : $t('nav.settings')"
          to="/settings"
        >
          <LayoutRailTip v-if="rail" :text="$t('nav.settings')" />
        </v-list-item>
        <LayoutThemeSwitcher :rail="rail" />
      </v-list>
    </template>
  </v-navigation-drawer>
</template>

<script setup lang="ts">
import { isNavDivider, NAV_KEYS, parseNavSection, type NavKey } from '~~/types/navigation'

const router = useRouter()
const { isNew } = useNewBadges()
const { layout, ready, load: loadLayout, retry: retryLayout } = useNavigationLayout()
// During the page load (also server-side): the sidebar starts in the saved order
await loadLayout()

// The editor only starts from the saved order - never from defaults that would overwrite it
const editing = ref(false)
const snackbarStore = useSnackbarStore()
const { t } = useI18n()
async function startEditing() {
  if (!ready.value) await retryLayout()
  if (ready.value) editing.value = true
  else snackbarStore.error(t('nav.arrange.loadFailed'))
}
const notesStore = useNotesStore()
const music = useMusicPlayer()
const encounterStore = useEncounterStore()

// Sections: folded ones are remembered on this computer. The page you're on stays visible.
const FOLD_KEY = 'dmhero.nav.folded'
const folded = ref<string[]>([])
onMounted(() => {
  try {
    folded.value = JSON.parse(localStorage.getItem(FOLD_KEY) ?? '[]')
  }
  catch {
    // storage blocked: everything starts open
  }
})
function toggleSection(id: string) {
  folded.value = folded.value.includes(id) ? folded.value.filter(x => x !== id) : [...folded.value, id]
  try {
    localStorage.setItem(FOLD_KEY, JSON.stringify(folded.value))
  }
  catch {
    // storage blocked: works for this visit
  }
}
const isNavKey = (entry: string): entry is NavKey => (NAV_KEYS as readonly string[]).includes(entry)
const { sectionName, sectionColor } = useNavSections()
const rows = computed(() => {
  let current: string | null = null
  return layout.value.map((entry) => {
    const section = parseNavSection(entry)
    if (section) current = section.id
    return { entry, section, hidden: !section && !!current && !props.rail && folded.value.includes(current) }
  })
})
const route = useRoute()
const isHere = (entry: NavKey) => {
  const to = NAV_ITEMS[entry].to
  return !!to && (route.path === to || route.path.startsWith(`${to}/`))
}

const hasCombatActive = computed(() =>
  encounterStore.encounters.some(e => e.status === 'active'),
)

interface Props {
  modelValue: boolean
  rail: boolean
  /** Lies over the page instead of beside it */
  phone?: boolean
  hasActiveCampaign: boolean
  activeCampaignName?: string | null
  isSearchActive: boolean
}

const props = defineProps<Props>()

// Collapsed to the rail: no room for the editor
watch(() => props.rail, (rail) => {
  if (rail) editing.value = false
})

const emit = defineEmits<{
  'update:model-value': [value: boolean]
  'update:rail': [value: boolean]
  'search-click': []
}>()

// The narrow menu opens from its dice or an empty spot; an icon only goes to its page
function openFrom(e: MouseEvent) {
  if (props.rail && !(e.target as Element).closest('.v-list-item')) emit('update:rail', false)
}
</script>

<style scoped>
/* Narrow: each icon in the middle of the bar, and no scroll bar pushing it aside (the wheel still scrolls) */
.nav-rail :deep(.v-navigation-drawer__content) {
  scrollbar-width: none;
}
.nav-rail :deep(.v-navigation-drawer__content::-webkit-scrollbar) {
  width: 0;
}
.nav-rail :deep(.v-list-item) {
  display: flex;
  justify-content: center;
  padding-inline: 0;
}
.nav-rail :deep(.v-list-item__prepend) {
  width: auto;
}
.nav-rail :deep(.v-list-item__spacer),
.nav-rail :deep(.v-list-item__content),
.nav-rail :deep(.v-list-item__append) {
  display: none;
}
.nav-section {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin: 10px 0 2px;
  padding: 3px 8px 3px 10px;
  border-left: 4px solid var(--sec);
  border-radius: 4px;
  font-size: 13px;
  font-weight: 700;
  color: var(--sec);
  cursor: pointer;
}
.nav-section:hover,
.nav-section:focus-visible {
  background: color-mix(in srgb, var(--sec) 14%, transparent);
  outline: none;
}
.nav-section__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.encounter-active {
  color: rgb(var(--v-theme-error)) !important;
}
.encounter-active :deep(.v-icon) {
  color: rgb(var(--v-theme-error)) !important;
}
.music-active :deep(.v-list-item__prepend .v-icon) {
  color: rgb(var(--v-theme-primary));
}
.music-nav-controls {
  margin-right: -8px;
}
</style>
