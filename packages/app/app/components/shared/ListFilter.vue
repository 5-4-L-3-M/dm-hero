<template>
  <div class="lf">
    <v-menu v-model="open" location="bottom start" :close-on-content-click="false" max-height="82vh">
      <template #activator="{ props: menu }">
        <v-btn v-bind="menu" size="small" class="text-none" :variant="active ? 'tonal' : 'text'" :color="active ? 'primary' : undefined" :prepend-icon="active ? 'mdi-filter' : 'mdi-filter-outline'">{{ $t('listFilter.filter') }}</v-btn>
      </template>
      <v-card width="440" max-width="94vw" border elevation="8" class="lf__card">
        <button v-if="partyPlace" type="button" class="bare lf__near" :class="{ 'lf__near--on': near }" :aria-pressed="near" :style="{ '--o': tone(ENTITY_COLORS.location) }" @click="filter.toggleNear()">
          <v-icon size="24">mdi-map-marker-radius</v-icon>
          <span><strong>{{ $t('listFilter.near') }}</strong><small>{{ partyPlace.name }}</small></span>
          <v-icon v-if="near" size="20">mdi-check</v-icon>
        </button>
        <section v-for="s in sections" :key="s.key">
          <h4>{{ $t(`listFilter.${s.key}`) }}</h4>
          <v-text-field v-if="s.options.length > 14" v-model="search[s.key]" :placeholder="$t('common.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details class="mb-1" />
          <div class="lf__grid">
            <button v-for="o in few(s.key, s.options)" :key="o.key" type="button" class="bare lf__one" :class="{ 'lf__one--on': picked[s.key].includes(o.key) }" :aria-pressed="picked[s.key].includes(o.key)" :style="{ '--o': tone(o.color) }" @click="filter.toggle(s.key, o.key)">
              <img v-if="o.image" :src="`/uploads/${o.image}`" alt="" /><v-icon v-else size="20">{{ o.icon }}</v-icon>
              <span>{{ o.label }}</span><small>{{ o.n }}</small>
            </button>
          </div>
          <button v-if="!search[s.key] && !all[s.key] && s.options.length > 8" type="button" class="bare lf__more" @click="all[s.key] = true">{{ $t('listFilter.more', { n: s.options.length - 8 }) }}</button>
        </section>
        <div class="lf__end">
          <span>{{ $t('listFilter.found', { n: filter.shown.value.length }, filter.shown.value.length) }}</span>
          <v-btn v-if="active" size="small" variant="text" class="text-none" @click="filter.clear()">{{ $t('listFilter.clear') }}</v-btn>
          <v-btn size="small" variant="tonal" color="primary" class="text-none" @click="open = false">{{ $t('common.done') }}</v-btn>
        </div>
      </v-card>
    </v-menu>
    <!-- What's on, in words, so a short list never looks like the whole one -->
    <button v-if="active" type="button" class="bare lf__now" @click="filter.clear()">
      <span>{{ words }}</span><v-icon size="16">mdi-close</v-icon>
      <v-tooltip activator="parent" location="top">{{ $t('listFilter.clear') }}</v-tooltip>
    </button>
    <v-menu v-if="badges.length" location="bottom start" :close-on-content-click="false">
      <template #activator="{ props: menu }">
        <v-btn v-bind="menu" size="small" variant="text" class="text-none" prepend-icon="mdi-shape-outline">{{ $t('listFilter.key') }}</v-btn>
      </template>
      <v-card width="440" max-width="94vw" border elevation="8" class="lf__card">
        <section v-for="k in keyGroups" :key="k.title">
          <h4>{{ k.title }}</h4>
          <div class="lf__grid">
            <span v-for="i in k.items" :key="i.label" class="lf__one lf__one--still" :style="{ '--o': tone(i.color) }"><v-icon size="20">{{ i.icon }}</v-icon><span>{{ i.label }}</span></span>
          </div>
        </section>
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { COUNT_LOOKS, ENTITY_COLORS } from '~/utils/entityColors'
import type { FilterOption, FilterSection, ListFilter } from '~/composables/useListFilter'

/** Every way to cut a list down, behind one button, and what the symbols on it mean behind another */
const props = withDefaults(defineProps<{ filter: ListFilter, /** npc, item, ... */ kind: string, /** The list's word group: npcs, items, ... */ words: string, badges?: string[] }>(), { badges: () => [] })
const { t } = useI18n()
const tone = useThemeTone()
const open = ref(false)
const search = reactive<Partial<Record<FilterSection, string>>>({})
const all = reactive<Partial<Record<FilterSection, boolean>>>({})
// A filter is one object of refs; unwrapped here so the template reads plainly
const near = computed(() => props.filter.near.value)
const partyPlace = computed(() => props.filter.partyPlace.value)
const active = computed(() => props.filter.active.value)
const sections = computed(() => props.filter.sections.value)
const picked = computed(() => props.filter.picked)
const words = computed(() => [near.value && t('listFilter.near'), ...props.filter.chosen.value.map(o => o.label)].filter(Boolean).join(', '))

function few(key: FilterSection, options: FilterOption[]) {
  const q = search[key]?.trim().toLowerCase()
  if (q) return options.filter(o => o.label.toLowerCase().includes(q)).slice(0, 24)
  return all[key] ? options : options.filter((o, i) => i < 8 || picked.value[key].includes(o.key))
}
const keyGroups = computed(() => [
  ...props.filter.legend.value.map(g => ({ title: t(`listFilter.${g.key}`), items: g.items as { label: string, icon: string, color: string }[] })),
  { title: t('listFilter.badges'), items: props.badges.map(b => ({ label: t(`${props.words}.badgeTooltips.${b}`), ...(COUNT_LOOKS[`${props.kind}.${b}`] ?? COUNT_LOOKS[b] ?? { icon: 'mdi-link', color: '#8a94a0' }) })) },
])
</script>

<style scoped>
.lf {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  min-width: 0;
}
.lf__card {
  padding: 12px 14px;
  overflow-y: auto;
}
.lf__near {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 8px 12px;
  text-align: left;
  background: color-mix(in srgb, var(--o) 12%, transparent);
  border-radius: 10px;
}
.lf__near span {
  flex: 1;
  line-height: 1.25;
}
.lf__near small {
  display: block;
  opacity: 0.7;
}
.lf__near .v-icon {
  color: var(--o);
}
.lf__near:hover {
  background: color-mix(in srgb, var(--o) 22%, transparent);
}
.lf__near--on {
  background: color-mix(in srgb, var(--o) 32%, transparent);
}
h4 {
  margin: 12px 0 4px;
  font-size: 13px;
  opacity: 0.7;
}
.lf__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 2px 6px;
}
.lf__one {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  min-height: 32px;
  padding: 4px 8px;
  font-size: 14px;
  line-height: 1.25;
  text-align: left;
  border-radius: 8px;
}
.lf__one span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.lf__one .v-icon {
  color: var(--o);
}
.lf__one img {
  width: 24px;
  height: 24px;
  object-fit: cover;
  object-position: top;
  border-radius: 50%;
}
.lf__one small {
  opacity: 0.55;
}
button.lf__one:hover {
  background: color-mix(in srgb, var(--o) 14%, transparent);
}
.lf__one--on {
  font-weight: 700;
  background: color-mix(in srgb, var(--o) 28%, transparent);
}
.lf__more {
  padding: 4px 8px;
  font-size: 13px;
  color: rgb(var(--v-theme-primary));
}
.lf__end {
  position: sticky;
  bottom: -12px;
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 10px 0 12px;
  margin: 8px 0 -12px;
  background: rgb(var(--v-theme-surface));
}
.lf__end span {
  flex: 1;
  font-size: 13.5px;
  opacity: 0.75;
}
.lf__now {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  max-width: 420px;
  font-size: 13.5px;
  font-weight: 600;
  text-align: left;
}
.lf__now .v-icon {
  opacity: 0.6;
}
.lf__now:hover .v-icon {
  opacity: 1;
}
</style>
