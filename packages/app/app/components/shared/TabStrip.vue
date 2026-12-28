<template>
  <!-- DM Screen, pinned faces, groups, then the rest. Drag to move; right click for more. -->
  <div ref="strip" class="strip" role="tablist" @wheel="onWheel">
    <button type="button" class="bare tab" role="tab" :aria-selected="tabs.activeKey === REFERENCE_KEY" @click="tabs.activate(REFERENCE_KEY)">
      <v-icon size="18" color="primary">mdi-book-open-variant</v-icon>
      <v-tooltip activator="parent" location="bottom">{{ $t('dmReference.title') }}</v-tooltip>
    </button>

    <div class="pins" :class="{ 'pins--into': over === 'pins' }" @dragover.prevent="over = 'pins'" @dragleave="over = ''" @drop.prevent="drop({ pinned: true })">
      <button v-for="t in tabs.pinnedTabs" :key="keyOf(t)" v-bind="handle(t)" type="button" class="bare tab tab--pin" role="tab" :aria-selected="tabs.activeKey === keyOf(t)" :aria-label="t.name" @click="tabs.activate(keyOf(t))" @contextmenu.prevent.stop="menuFor($event, t)">
        <SharedTabPic :id="t.id" :type="t.type" :size="26" />
        <v-tooltip activator="parent" location="bottom">{{ t.name }}</v-tooltip>
      </button>
    </div>

    <div v-for="g in tabs.groups" :key="g.id" class="group" :class="{ 'group--into': over === `g${g.id}` }" :style="{ '--g': tone(g.color) }" @dragover.prevent="over = `g${g.id}`" @dragleave="over = ''" @drop.prevent="drop({ group: g.id })">
      <button type="button" class="bare group__name" :aria-expanded="!g.folded" @click="tabs.changeGroup(g.id, { folded: !g.folded })" @contextmenu.prevent.stop="groupMenu($event, g)">
        {{ g.name }}<small v-if="g.folded">{{ tabs.inGroup(g.id).length }}</small>
        <v-tooltip activator="parent" location="bottom">{{ $t(g.folded ? 'entityTabs.unfold' : 'entityTabs.fold') }}</v-tooltip>
      </button>
      <template v-if="!g.folded">
        <button v-for="t in tabs.inGroup(g.id)" :key="keyOf(t)" v-bind="handle(t)" type="button" class="bare tab" role="tab" :aria-selected="tabs.activeKey === keyOf(t)" @click="tabs.activate(keyOf(t))" @contextmenu.prevent.stop="menuFor($event, t)" @auxclick.middle.prevent="tabs.close(keyOf(t))" @drop.prevent.stop="drop({ before: keyOf(t) })">
          <SharedTabPic :id="t.id" :type="t.type" :size="22" /><span class="tab__name">{{ t.name || '…' }}</span>
          <v-icon size="16" class="tab__close" role="button" :aria-label="$t('entityTabs.closeTab')" @click.stop="tabs.close(keyOf(t))">mdi-close</v-icon>
        </button>
      </template>
    </div>

    <button v-if="tabs.page" type="button" class="bare tab" role="tab" :aria-selected="tabs.activeKey === PAGE_KEY" @click="tabs.activate(PAGE_KEY)" @auxclick.middle.prevent="tabs.closePage()">
      <v-icon size="18" :style="tabs.page.color ? { color: tone(tabs.page.color) } : undefined">{{ tabs.page.icon }}</v-icon><span class="tab__name">{{ tabs.page.title }}</span>
      <v-icon size="16" class="tab__close" role="button" :aria-label="$t('entityTabs.closeTab')" @click.stop="tabs.closePage()">mdi-close</v-icon>
    </button>
    <button v-if="tabs.rule" type="button" class="bare tab" role="tab" :aria-selected="tabs.activeKey === RULE_KEY" @click="tabs.activate(RULE_KEY)" @auxclick.middle.prevent="tabs.closeRule()">
      <v-icon size="18" :style="{ color: tone(ruleLook(tabs.rule).color) }">{{ ruleLook(tabs.rule).icon }}</v-icon><span class="tab__name">{{ tabs.rule.name }}</span>
      <v-icon size="16" class="tab__close" role="button" :aria-label="$t('entityTabs.closeTab')" @click.stop="tabs.closeRule()">mdi-close</v-icon>
    </button>
    <button v-for="t in tabs.freeTabs" :key="keyOf(t)" v-bind="handle(t)" type="button" class="bare tab" :class="{ 'tab--loose': !t.kept }" role="tab" :aria-selected="tabs.activeKey === keyOf(t)" @click="tabs.activate(keyOf(t))" @dblclick="tabs.hold(keyOf(t), {})" @contextmenu.prevent.stop="menuFor($event, t)" @auxclick.middle.prevent="tabs.close(keyOf(t))" @drop.prevent.stop="drop({ before: keyOf(t) })">
      <SharedTabPic :id="t.id" :type="t.type" :size="22" /><span class="tab__name">{{ t.name || '…' }}</span>
      <v-icon size="16" class="tab__close" role="button" :aria-label="$t('entityTabs.closeTab')" @click.stop="tabs.close(keyOf(t))">mdi-close</v-icon>
    </button>
    <!-- Drop here to take a tab out of its group -->
    <div class="strip__end" @dragover.prevent @drop.prevent="drop({})" />

    <!-- Right click on a tab -->
    <v-menu v-model="menu.open" :target="menu.at" :close-on-content-click="false">
      <v-card v-if="menu.tab" min-width="230" border elevation="8" class="py-1">
        <v-list density="compact" bg-color="transparent">
          <v-list-item :prepend-icon="menu.tab.pinned ? 'mdi-pin-off' : 'mdi-pin'" :title="$t(menu.tab.pinned ? 'entityTabs.unpin' : 'entityTabs.pin')" @click="act(() => tabs.hold(keyOf(menu.tab!), { pinned: !menu.tab!.pinned }))" />
          <v-list-item v-if="!menu.tab.kept && !isSafe(menu.tab)" prepend-icon="mdi-tab-plus" :title="$t('entityTabs.keep')" @click="act(() => tabs.hold(keyOf(menu.tab!), {}))" />
          <v-list-subheader>{{ $t('entityTabs.group') }}</v-list-subheader>
          <v-list-item v-for="g in tabs.groups" :key="g.id" :title="g.name" :active="menu.tab.group === g.id" @click="act(() => tabs.hold(keyOf(menu.tab!), { group: menu.tab!.group === g.id ? null : g.id, pinned: false }))"><template #prepend><i class="spot" :style="{ background: tone(g.color) }" /></template></v-list-item>
        </v-list>
        <form class="px-3 pb-2" @submit.prevent="newGroup"><v-text-field v-model="groupName" :placeholder="$t('entityTabs.newGroup')" append-inner-icon="mdi-plus" density="compact" variant="outlined" hide-details maxlength="30" @click:append-inner="newGroup" /></form>
        <v-divider />
        <v-list density="compact" bg-color="transparent">
          <v-list-item prepend-icon="mdi-close" :title="$t('entityTabs.closeTab')" @click="act(() => tabs.close(keyOf(menu.tab!)))" />
          <v-list-item prepend-icon="mdi-close-box-outline" :title="$t('entityTabs.closeOthers')" @click="act(() => tabs.closeOthers(keyOf(menu.tab!)))" />
        </v-list>
      </v-card>
      <v-card v-else-if="menu.group" min-width="230" border elevation="8" class="py-2">
        <div class="px-3">
          <v-text-field :model-value="menu.group.name" :label="$t('entityTabs.groupName')" density="compact" variant="outlined" hide-details maxlength="30" @change="rename" />
          <div class="d-flex ga-2 my-3"><button v-for="c in GROUP_COLORS" :key="c" type="button" class="bare spot spot--pick" :class="{ 'spot--on': menu.group.color === c }" :style="{ background: tone(c) }" :aria-label="c" @click="tabs.changeGroup(menu.group!.id, { color: c })" /></div>
        </div>
        <v-list density="compact" bg-color="transparent">
          <v-list-item prepend-icon="mdi-ungroup" :title="$t('entityTabs.ungroup')" @click="act(() => tabs.removeGroup(menu.group!.id))" />
          <v-list-item prepend-icon="mdi-close" :title="$t('entityTabs.closeGroup')" @click="act(() => tabs.removeGroup(menu.group!.id, true))" />
        </v-list>
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import { GROUP_COLORS, PAGE_KEY, REFERENCE_KEY, RULE_KEY, entityTabKey, isSafe, type EntityTab, type TabGroup } from '~/stores/entityTabs'
import { ruleLook } from '~/utils/rules'

/** The tabs of the side panel. A tab in italics is the one plain clicks use again. */
const tabs = useEntityTabsStore()
const tone = useThemeTone()
const keyOf = (t: EntityTab) => entityTabKey(t)

const strip = ref<HTMLElement | null>(null)
function onWheel(e: WheelEvent) {
  if (strip.value && !e.shiftKey && !e.deltaX) strip.value.scrollLeft += e.deltaY
}
watch(() => [tabs.activeKey, tabs.count], async () => {
  await nextTick()
  strip.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
})

// --- dragging ------------------------------------------------------------------
const dragged = ref('')
const over = ref('')
const handle = (t: EntityTab) => ({
  draggable: true,
  onDragstart: () => (dragged.value = keyOf(t)),
  onDragend: () => (dragged.value = over.value = ''),
  onDragover: (e: DragEvent) => e.preventDefault(),
})
function drop(to: Parameters<typeof tabs.move>[1]) {
  if (dragged.value) tabs.move(dragged.value, to)
  dragged.value = over.value = ''
}

// --- right click ---------------------------------------------------------------
const menu = reactive({ open: false, at: [0, 0] as [number, number], tab: null as EntityTab | null, group: null as TabGroup | null })
const menuFor = (e: MouseEvent, tab: EntityTab) => Object.assign(menu, { open: true, at: [e.clientX, e.clientY], tab, group: null })
const groupMenu = (e: MouseEvent, group: TabGroup) => Object.assign(menu, { open: true, at: [e.clientX, e.clientY], tab: null, group })
function act(what: () => void) {
  what()
  menu.open = false
}
const groupName = ref('')
function newGroup() {
  if (!groupName.value.trim() || !menu.tab) return
  tabs.addGroup(groupName.value.trim(), keyOf(menu.tab))
  groupName.value = ''
  menu.open = false
}
function rename(e: Event) {
  const name = (e.target as HTMLInputElement).value.trim()
  if (name && menu.group) tabs.changeGroup(menu.group.id, { name })
}
</script>

<style scoped>
.strip {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 3px;
  min-width: 0;
  height: 48px;
  padding: 0 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.tab {
  display: inline-flex;
  flex: 0 1 auto;
  min-width: 66px;
  align-items: center;
  gap: 6px;
  height: 34px;
  position: relative;
  padding: 0 10px 0 7px;
  font-size: 13.5px;
  border-radius: 9px;
  cursor: pointer;
}
.tab:hover {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.tab[aria-selected='true'] {
  font-weight: 600;
  background: rgba(var(--v-theme-primary), 0.2);
}
.tab--pin,
.strip > .tab:first-child {
  flex-shrink: 0;
  min-width: 0;
  padding: 0 8px;
}
.tab--loose .tab__name {
  font-style: italic;
}
.tab__name {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tab .v-icon {
  flex-shrink: 0;
}
/* Lies over the end of the name, only on the tab you're at: short names stay readable */
.tab__close {
  position: absolute;
  right: 4px;
  opacity: 0;
  background: rgb(var(--v-theme-surface));
  border-radius: 50%;
}
.tab:hover .tab__close,
.tab[aria-selected='true'] .tab__close {
  opacity: 1;
}
.tab[aria-selected='true'] {
  padding-right: 24px;
}
.tab__close:hover {
  background: rgba(var(--v-theme-on-surface), 0.24);
}
/* A group's tabs shrink along with the others */
.group {
  display: contents;
}
.group .tab {
  box-shadow: inset 0 -2px var(--g);
}
.pins {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 3px;
}
.strip__end {
  flex: 1 0 10px;
  height: 34px;
}
.pins--into {
  min-width: 26px;
}
.group--into .group__name {
  outline: 2px solid rgb(var(--v-theme-on-surface));
}
.pins--into {
  background: rgba(var(--v-theme-on-surface), 0.12);
}
.group__name {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  border-radius: 8px;
  color: rgb(var(--v-theme-surface));
  background: var(--g);
  cursor: pointer;
}
.spot {
  flex-shrink: 0;
  width: 13px;
  height: 13px;
  margin-right: 14px;
  border-radius: 50%;
}
.spot--pick {
  width: 21px;
  height: 21px;
  margin: 0;
  cursor: pointer;
}
.spot--on {
  outline: 2px solid rgb(var(--v-theme-on-surface));
  outline-offset: 2px;
}
</style>
