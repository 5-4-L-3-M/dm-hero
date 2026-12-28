<template>
  <div v-if="list.long || list.active" class="lbar" :class="{ 'lbar--inline': inline }">
    <v-text-field v-if="!noSearch" :model-value="list.search" :placeholder="$t('common.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="solo-filled" flat hide-details clearable rounded="pill" class="lbar__find" @update:model-value="list.set({ search: $event ?? '' })" />
    <v-menu v-if="list.options.length > 1" location="bottom start" :close-on-content-click="false">
      <template #activator="{ props: menu }">
        <v-btn v-bind="menu" size="small" class="text-none" :variant="list.chosen.length ? 'tonal' : 'text'" :color="list.chosen.length ? 'primary' : undefined" :prepend-icon="list.chosen.length ? 'mdi-filter' : 'mdi-filter-outline'">{{ list.chosen.length ? list.chosen.map(o => o.label).join(', ') : $t('listFilter.filter') }}</v-btn>
      </template>
      <v-card width="440" max-width="94vw" max-height="70vh" border elevation="8" class="pa-3 overflow-y-auto">
        <div class="lbar__kinds">
          <button v-for="o in list.options" :key="o.key" type="button" class="bare kind" :class="{ 'kind--on': list.picked.includes(o.key) }" :aria-pressed="list.picked.includes(o.key)" :style="{ '--o': tone(o.color) }" @click="list.toggle(o.key)">
            <v-icon size="19">{{ o.icon }}</v-icon><span>{{ o.label }}</span><small>{{ o.n }}</small>
          </button>
        </div>
      </v-card>
    </v-menu>
    <v-btn v-if="list.active" size="small" variant="text" class="text-none" prepend-icon="mdi-close" @click="list.clear()">{{ $t('listFilter.clear') }}</v-btn>
    <slot />
    <v-spacer />
    <v-menu location="bottom end">
      <template #activator="{ props: menu }">
        <v-btn v-bind="menu" size="small" variant="text" class="text-none" prepend-icon="mdi-sort">{{ $t(`listBar.sorts.${list.sort}`) }}</v-btn>
      </template>
      <v-list density="compact">
        <v-list-item v-for="s in list.sorts" :key="s" :title="$t(`listBar.sorts.${s}`)" :active="s === list.sort" @click="list.set({ sort: s })" />
      </v-list>
    </v-menu>
    <span v-if="!noView" class="lbar__views" role="group" :aria-label="$t('listBar.view')">
      <button v-for="v in VIEWS" :key="v.key" type="button" class="bare" :class="{ on: list.view === v.key }" :aria-pressed="list.view === v.key" :aria-label="$t(`listBar.${v.key}`)" @click="list.set({ view: v.key })"><v-icon size="19">{{ v.icon }}</v-icon><v-tooltip activator="parent" location="top">{{ $t(`listBar.${v.key}`) }}</v-tooltip></button>
    </span>
  </div>
</template>

<script setup lang="ts">
import type { GrowingList } from '~/composables/useGrowingList'

/** Search, filter, order, and list or pictures: the same bar over every list that can grow. Not there while the list is short. */
defineProps<{ list: GrowingList, /** The page has its own search field */ noSearch?: boolean, noView?: boolean, /** Inside a row of other buttons */ inline?: boolean }>()
const tone = useThemeTone()
const VIEWS = [{ key: 'grid', icon: 'mdi-view-grid-outline' }, { key: 'list', icon: 'mdi-view-list-outline' }] as const
</script>

<style scoped>
.lbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-bottom: 12px;
}
.lbar--inline {
  margin: 0;
}
.lbar__find {
  flex: 0 1 260px;
  min-width: 160px;
}
.lbar__kinds {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 2px 6px;
}
.kind {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 4px 8px;
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  border-radius: 8px;
}
.kind .v-icon {
  color: var(--o);
}
.kind span {
  flex: 1;
  min-width: 0;
}
.kind small {
  opacity: 0.55;
}
.kind:hover {
  background: color-mix(in srgb, var(--o) 14%, transparent);
}
.kind--on {
  font-weight: 700;
  background: color-mix(in srgb, var(--o) 28%, transparent);
}
.lbar__views {
  display: inline-flex;
  padding: 2px;
  background: rgba(var(--v-theme-on-surface), 0.07);
  border-radius: 9px;
}
.lbar__views button {
  display: grid;
  place-items: center;
  width: 34px;
  height: 28px;
  cursor: pointer;
  border-radius: 7px;
  opacity: 0.65;
}
.lbar__views button:hover {
  opacity: 1;
}
.lbar__views .on {
  background: rgba(var(--v-theme-primary), 0.3);
  opacity: 1;
}
</style>
