<template>
  <div class="tabs">
    <div class="tabs__list" role="tablist">
      <div v-for="(tab, i) in dash.tabs" :key="tab.id" class="tabs__tab" :class="{ 'tabs__tab--on': tab.id === model }" :style="{ '--tab': tab.color ?? 'rgb(var(--v-theme-primary))' }">
        <button type="button" role="tab" :aria-selected="tab.id === model" class="bare tabs__open" @click="model = tab.id" @dblclick="startEdit(tab)">
          <v-icon size="18">{{ tab.icon }}</v-icon>{{ nameOf(tab) }}
        </button>
        <v-menu v-if="tab.id === model">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" icon="mdi-dots-vertical" size="x-small" variant="text" :aria-label="$t('dashboardBoards.tab.options')" />
          </template>
          <v-list density="compact">
            <v-list-item prepend-icon="mdi-pencil" :title="$t('dashboardBoards.tab.edit')" @click="startEdit(tab)" />
            <v-list-item prepend-icon="mdi-arrow-left" :title="$t('dashboardBoards.tab.left')" :disabled="i === 0" @click="move(i, -1)" />
            <v-list-item prepend-icon="mdi-arrow-right" :title="$t('dashboardBoards.tab.right')" :disabled="i === dash.tabs.length - 1" @click="move(i, 1)" />
            <v-list-item prepend-icon="mdi-close" :title="$t('dashboardBoards.tab.remove')" :disabled="dash.tabs.length < 2" @click="remove(tab)" />
          </v-list>
        </v-menu>
      </div>
      <v-menu>
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-plus" size="small" variant="text" :disabled="dash.tabs.length >= MAX_TABS" :aria-label="$t('dashboardBoards.tab.add')" />
        </template>
        <v-list density="compact">
          <v-list-item v-for="(p, key) in TAB_PRESETS" :key="key" :title="$t(`dashboardBoards.presets.${key}`)" @click="add(key)">
            <template #prepend><v-icon :color="p.color">{{ p.icon }}</v-icon></template>
          </v-list-item>
          <template v-if="missing.length">
            <v-divider />
            <v-list-item v-for="tab in missing" :key="tab.id" :title="nameOf(tab)" @click="bringBack(tab)">
              <template #prepend><v-icon :color="tab.color ?? undefined">{{ tab.icon }}</v-icon></template>
            </v-list-item>
          </template>
        </v-list>
      </v-menu>
    </div>
    <v-btn v-if="removed" size="small" variant="tonal" prepend-icon="mdi-undo" @click="undoRemove">{{ $t('dashboardBoards.tab.undo', { name: nameOf(removed.tab) }) }}</v-btn>
    <slot />

    <v-dialog v-model="editing" max-width="420">
      <v-card v-if="draft" :title="$t('dashboardBoards.tab.edit')">
        <v-card-text>
          <v-text-field v-model="draft.name" :placeholder="nameOf({ ...draft, name: null })" :label="$t('dashboardBoards.tab.name')" maxlength="40" variant="outlined" density="comfortable" autofocus @keydown.enter="saveEdit" />
          <div class="tabs__picks">
            <button v-for="c in TAB_COLORS" :key="c" type="button" class="bare tabs__swatch" :class="{ 'tabs__swatch--on': draft.color === c }" :style="{ background: c }" :aria-label="c" @click="draft.color = c" />
          </div>
          <div class="tabs__picks mt-3">
            <v-btn v-for="icon in TAB_ICONS" :key="icon" :icon="icon" size="small" :variant="draft.icon === icon ? 'flat' : 'text'" :color="draft.icon === icon ? draft.color ?? 'primary' : undefined" @click="draft.icon = icon" />
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="editing = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="saveEdit">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { BUILT_IN_TABS, MAX_TABS, TAB_COLORS, TAB_ICONS, TAB_PRESETS, isOwnBoard, type DashboardTab, type TabPreset } from '~~/types/dashboard'

/** The dashboard's tabs: add, name, colour, move and remove them right here. */
const model = defineModel<string>({ required: true })
const dash = useDashboardStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const nameOf = (tab: DashboardTab) => tab.name || (isOwnBoard(tab.id) ? t('dashboardBoards.tab.untitled') : t(`dashboardBoards.tabs.${tab.id}`))
const missing = computed(() => BUILT_IN_TABS.filter(b => !dash.tabs.some(x => x.id === b.id)))

async function save(tabs: DashboardTab[]) {
  try {
    await dash.saveTabs(tabs)
    return true
  }
  catch {
    snackbar.error(t('dashboardBoards.tab.saveFailed'))
    return false
  }
}

async function add(preset: TabPreset) {
  const p = TAB_PRESETS[preset]
  const tab: DashboardTab = { id: `tab-${Date.now().toString(36)}`, name: preset === 'blank' ? null : t(`dashboardBoards.presets.${preset}`), icon: p.icon, color: p.color }
  if (!await save([...dash.tabs, tab])) return
  await dash.save(tab.id, p.cards.map(c => ({ ...c })))
  model.value = tab.id
  if (preset === 'blank') startEdit(tab)
}
async function bringBack(tab: DashboardTab) {
  if (await save([...dash.tabs, { ...tab }])) model.value = tab.id
}
function move(i: number, by: -1 | 1) {
  const next = [...dash.tabs]
  const [tab] = next.splice(i, 1)
  next.splice(i + by, 0, tab!)
  save(next)
}

// Removing asks nothing: Undo puts the tab back with its cards
const removed = ref<{ tab: DashboardTab, at: number } | null>(null)
async function remove(tab: DashboardTab) {
  const at = dash.tabs.findIndex(x => x.id === tab.id)
  if (!await save(dash.tabs.filter(x => x.id !== tab.id))) return
  removed.value = { tab, at }
  model.value = (dash.tabs[at] ?? dash.tabs[at - 1] ?? dash.tabs[0])!.id
}
async function undoRemove() {
  const r = removed.value
  if (!r) return
  const next = [...dash.tabs]
  next.splice(r.at, 0, r.tab)
  if (!await save(next)) return
  removed.value = null
  model.value = r.tab.id
}

const draft = ref<DashboardTab | null>(null)
const editing = ref(false)
function startEdit(tab: DashboardTab) {
  draft.value = { ...tab }
  editing.value = true
}
async function saveEdit() {
  const d = draft.value
  if (d && await save(dash.tabs.map(x => (x.id === d.id ? { ...d, name: d.name?.trim() || null } : x)))) editing.value = false
}
</script>

<style scoped>
.tabs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tabs__list {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1 1 auto;
}
.tabs__tab {
  display: flex;
  align-items: center;
  border-radius: 8px;
  border-bottom: 3px solid transparent;
}
.tabs__tab--on {
  background: color-mix(in srgb, var(--tab) 16%, transparent);
  border-bottom-color: var(--tab);
}
.tabs__open {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.tabs__open .v-icon {
  color: var(--tab);
}
.tabs__open:hover {
  background: color-mix(in srgb, var(--tab) 12%, transparent);
}
.tabs__open:focus-visible {
  outline: 2px solid var(--tab);
}
.tabs__picks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tabs__swatch {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  cursor: pointer;
}
.tabs__swatch--on {
  outline: 3px solid rgb(var(--v-theme-on-surface));
  outline-offset: 2px;
}
</style>
