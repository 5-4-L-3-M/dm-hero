<template>
  <v-menu v-model="open" :close-on-content-click="false" location="bottom start">
    <template #activator="{ props: menu }">
      <button v-bind="menu" type="button" class="bare add"><v-icon size="17">{{ icon }}</v-icon>{{ label }}</button>
    </template>
    <v-card width="320" class="pa-2" border elevation="8">
      <v-autocomplete autofocus :items="list" item-title="name" item-value="id" :placeholder="$t('common.search')" prepend-inner-icon="mdi-magnify" density="compact" variant="outlined" hide-details auto-select-first :model-value="null" @update:model-value="pick">
        <template #item="{ props: item, item: row }">
          <v-list-item v-bind="item"><template #prepend><SharedEntityIcon v-if="row.type" :id="row.id" :type="row.type" size="18" class="mr-3" /><v-icon v-else size="18" class="mr-3">mdi-movie-open</v-icon></template></v-list-item>
        </template>
      </v-autocomplete>
    </v-card>
  </v-menu>
</template>

<script setup lang="ts">
/** "+ Link something": a small search over entries (of some kinds), or over a list of your own such as scenes */
const props = withDefaults(defineProps<{ label: string, icon?: string, /** Entry types to offer; all when left out */ types?: string[], items?: Array<{ id: number, name: string, type?: string }>, not?: number[] }>(), { icon: 'mdi-plus', types: undefined, items: undefined, not: () => [] })
const emit = defineEmits<{ pick: [id: number] }>()
const story = useStoryBoardStore()
const open = ref(false)
const list = computed(() => (props.items ?? story.entities.filter(e => !props.types || props.types.includes(e.type))).filter(e => !props.not.includes(e.id)).map(e => ({ id: e.id, name: e.name, type: e.type })))
function pick(id: number | null) {
  if (!id) return
  open.value = false
  emit('pick', id)
}
</script>

<style scoped>
.add {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 38px;
  padding: 4px 13px 4px 10px;
  font-size: 13.5px;
  cursor: pointer;
  border: 1.5px dashed rgba(var(--v-theme-on-surface), 0.28);
  border-radius: 11px;
  opacity: 0.85;
}
.add:hover {
  background: rgba(var(--v-theme-on-surface), 0.07);
  opacity: 1;
}
</style>
