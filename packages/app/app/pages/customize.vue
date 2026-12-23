<template>
  <v-container fluid>
    <UiPageHeader :title="$t('customize.title')" icon="mdi-brush" color="#c05f8e" />

    <section v-for="s in SECTIONS" :id="s.key" :key="s.key" class="fold" :style="{ '--kind': tone(s.color) }">
      <button type="button" class="bare fold__head" :aria-expanded="isOpen(s.key)" @click="toggle(s.key)">
        <v-icon size="22">{{ s.icon }}</v-icon>{{ $t(`customize.sections.${s.key}`) }}
        <span class="fold__what">{{ s.parts.map(p => $t(`customize.groups.${p}`)).join(' · ') }}</span>
        <v-icon size="20">{{ isOpen(s.key) ? 'mdi-chevron-up' : 'mdi-chevron-down' }}</v-icon>
      </button>
      <v-expand-transition>
        <div v-if="isOpen(s.key)" class="fold__body">
          <template v-if="s.key === 'world'">
            <CustomizeLooks group="weather" />
            <CustomizeLooks group="times" />
          </template>
          <template v-else-if="s.key === 'people'">
            <CustomizeLooks group="npcTypes" :extra="extraTypes" />
            <CustomizeCardLines v-if="campaign.activeCampaignIdNumber" />
            <CustomizeLooks group="conditions" />
          </template>
          <template v-else>
            <CustomizePart :title="$t('customize.groups.theme')" :changed="current !== defaultTheme" @reset="resetTheme">
              <div class="d-flex flex-wrap ga-2">
                <button v-for="name in available" :key="name" type="button" class="bare pick" :class="{ 'pick--on': current === name }" :aria-pressed="current === name" @click="setTheme(name)">
                  <span class="pick__swatch" :style="{ background: `linear-gradient(120deg, ${shade(name, 'background')} 50%, ${shade(name, 'primary')} 50%)` }" />{{ $t(`themes.${name}`) }}
                </button>
              </div>
            </CustomizePart>
            <CustomizeLooks group="kinds" />
            <CustomizePart :title="$t('customize.groups.spacing')" :changed="spacing !== 'normal'" @reset="set({ spacing: null })">
              <div class="d-flex flex-wrap ga-2">
                <button v-for="v in SPACINGS" :key="v" type="button" class="bare pick pick--gap" :class="{ 'pick--on': spacing === v }" :aria-pressed="spacing === v" @click="set({ spacing: v })">
                  <span class="gap" :class="`gap--${v}`"><i v-for="n in 4" :key="n" /></span>{{ $t(`customize.spacings.${v}`) }}
                </button>
              </div>
            </CustomizePart>
            <CustomizePart :title="$t('customize.groups.size')" :changed="zoom !== 1" @reset="set({ zoom: null })">
              <div v-if="canZoom" class="d-flex flex-wrap align-end ga-2">
                <button v-for="z in SIZES" :key="z" type="button" class="bare pick" :class="{ 'pick--on': zoom === z }" :aria-pressed="zoom === z" @click="set({ zoom: z })"><b :style="{ fontSize: `${16 * z}px` }">Aa</b>{{ Math.round(z * 100) }}%</button>
              </div>
              <p v-else class="text-body-small text-medium-emphasis mb-0">{{ $t('customize.sizeOnlyApp') }}</p>
            </CustomizePart>
          </template>
        </div>
      </v-expand-transition>
    </section>
  </v-container>
</template>

<script setup lang="ts">
import { useTheme } from 'vuetify'
import { LOOKS, type Custom, type Spacing } from '~~/types/looks'
import type { NPC } from '~~/types/npc'
import { toArray } from '~/utils/array'

const SECTIONS = [
  { key: 'world', icon: 'mdi-earth', color: '#4f8fe0', parts: ['weather', 'times'] },
  { key: 'people', icon: 'mdi-account-group', color: '#2fa8b5', parts: ['npcTypes', 'cards', 'conditions'] },
  { key: 'look', icon: 'mdi-palette', color: '#c05f8e', parts: ['theme', 'kinds', 'spacing', 'size'] },
]
const SPACINGS: Spacing[] = ['snug', 'normal', 'roomy']
const SIZES = [0.85, 0.9, 1, 1.1, 1.2, 1.35]

const { t } = useI18n()
const route = useRoute()
const tone = useThemeTone()
const campaign = useCampaignStore()
const snackbar = useSnackbarStore()
const { custom, save } = useCustomize()
const { current, setTheme, reset: resetTheme, available, defaultTheme } = useThemePreference()
const themes = useTheme().themes
const shade = (name: string, color: string) => String(themes.value[name]?.colors[color] ?? '')

// "#world" in the address opens that part, else the first
const opened = ref<string[]>([SECTIONS.some(s => `#${s.key}` === route.hash) ? route.hash.slice(1) : 'world'])
const isOpen = (key: string) => opened.value.includes(key)
const toggle = (key: string) => {
  opened.value = isOpen(key) ? opened.value.filter(k => k !== key) : [...opened.value, key]
}

const spacing = computed(() => custom.value.spacing ?? 'normal')
const zoom = computed(() => custom.value.zoom ?? 1)
const canZoom = ref(false)
onMounted(() => {
  canZoom.value = !!window.electronAPI?.setZoom
})
async function set(patch: { [K in keyof Custom]: Custom[K] | null }) {
  await save(patch).catch(() => snackbar.error(t('customize.saveFailed')))
}

/** Types typed on people that aren't on the list, ready to get a picture and a color */
const usedTypes = ref<string[]>([])
watch(() => campaign.activeCampaignIdNumber, async (campaignId) => {
  const npcs = campaignId ? await $fetch<NPC[]>('/api/npcs', { query: { campaignId } }).catch(() => []) : []
  usedTypes.value = [...new Set(npcs.flatMap(n => toArray(n.metadata?.type)))]
}, { immediate: true })
const extraTypes = computed(() => usedTypes.value.filter(k => k && k.length <= 32 && !LOOKS.npcTypes.some(l => l.key === k)))
</script>

<style scoped>
.fold {
  margin-bottom: var(--room);
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-left: 4px solid var(--kind);
  border-radius: 12px;
}
.fold__head {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 12px 14px;
  font-size: 17px;
  font-weight: 700;
  cursor: pointer;
}
.fold__head > .v-icon:first-child {
  color: var(--kind);
}
.fold__head:hover,
.fold__head:focus-visible {
  outline: none;
  background: color-mix(in srgb, var(--kind) 10%, transparent);
}
.fold__what {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 400;
  text-align: left;
  opacity: 0.65;
}
.fold__body {
  padding: 0 16px 6px;
}
.pick {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 4px 14px 4px 8px;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.2);
  border-radius: 10px;
}
.pick:hover,
.pick:focus-visible {
  outline: none;
  border-color: var(--kind);
}
.pick--on {
  border-color: var(--kind);
  background: color-mix(in srgb, var(--kind) 22%, transparent);
}
.pick__swatch {
  width: 34px;
  height: 26px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.25);
  border-radius: 6px;
}
/* Four little cards, as close together as the setting puts them */
.gap {
  display: grid;
  grid-template-columns: 14px 14px;
  gap: 4px;
}
.gap i {
  height: 9px;
  border-radius: 2px;
  background: var(--kind);
}
.gap--snug {
  gap: 2px;
}
.gap--roomy {
  gap: 7px;
}
</style>
