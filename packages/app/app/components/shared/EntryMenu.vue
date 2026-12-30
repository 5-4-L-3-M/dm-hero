<template>
  <v-menu v-model="open" :target="at">
    <v-list v-if="entry" density="compact" border rounded="lg" elevation="8" bg-color="surface">
      <v-list-item prepend-icon="mdi-tab" :title="$t('entityTabs.openHere')" @click="tabs.open(entry.type, entry.id, entry.name)" />
      <v-list-item prepend-icon="mdi-tab-plus" :title="$t('entityTabs.openNew')" @click="tabs.open(entry.type, entry.id, entry.name, true)" />
      <v-list-item v-if="entry.type === 'item'" prepend-icon="mdi-exclamation-thick" :title="$t(quests.of(entry.id) ? 'questItems.not' : 'questItems.make')" @click="quests.mark({ item: entry.id }, quests.of(entry.id) ? false : null)" />
      <v-list-item prepend-icon="mdi-pin" :title="$t('entityTabs.openPinned')" @click="pin" />
      <v-divider v-if="tabsToPut.length" class="my-1" />
      <v-list-subheader v-if="tabsToPut.length">{{ $t('dashboardBoards.toOne') }}</v-list-subheader>
      <v-list-item v-for="d in tabsToPut" :key="d.id" :prepend-icon="d.icon" :title="d.name" @click="put(d, { entry: entry!.type, id: entry!.id, name: entry!.name })" />
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import { entityTabKey, toPreviewType, type EntityTab } from '~/stores/entityTabs'

/** Right click on any name or face, anywhere in the app: here, in a new tab, or pinned */
const tabs = useEntityTabsStore()
const hover = useHoverCardStore()
const story = useStoryBoardStore()
const quests = useQuestItemsStore()
const { tabs: tabsToPut, load: loadTabs, put } = usePutOnDashboard()
const open = ref(false)
const at = ref<[number, number]>([0, 0])
const entry = ref<Pick<EntityTab, 'type' | 'id' | 'name'> | null>(null)

/** What was clicked: marked with data-entry="npc:12", or the name the pointer rests on */
function entryAt(el: Element) {
  const marked = el.closest<HTMLElement>('[data-entry]')?.dataset.entry?.split(':')
  const resting = hover.at?.el.contains(el) ? hover.at : null
  const type = toPreviewType(marked?.[0] ?? resting?.type)
  const id = Number(marked?.[1] ?? resting?.id)
  return type && id ? { type, id, name: story.entities.find(e => e.id === id)?.name ?? '' } : null
}
function onMenu(e: MouseEvent) {
  if (e.defaultPrevented || !(e.target instanceof Element)) return
  const found = entryAt(e.target)
  if (!found) return
  e.preventDefault()
  hover.out()
  entry.value = found
  at.value = [e.clientX, e.clientY]
  open.value = true
  loadTabs()
}
function pin() {
  const { type, id, name } = entry.value!
  tabs.open(type, id, name, true)
  tabs.hold(entityTabKey({ type, id }), { pinned: true })
}
onMounted(() => window.addEventListener('contextmenu', onMenu))
onBeforeUnmount(() => window.removeEventListener('contextmenu', onMenu))
</script>
