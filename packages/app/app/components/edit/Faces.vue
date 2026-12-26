<template>
  <div class="edit-wide">
    <div class="faces">
      <span v-for="e in picked" :key="e.id" class="faces__one">
        <SharedFace :id="e.id" :name="e.name" :image="e.image_url" :type="e.type" :size="54" />
        <button type="button" class="bare faces__off" :aria-label="$t('edit.takeOut', { name: e.name })" @click="ids = ids.filter(i => i !== e.id)"><v-icon size="13">mdi-close</v-icon></button>
      </span>
      <button type="button" class="bare faces__add" :aria-label="label" @click="adding = !adding"><i><v-icon size="22">{{ adding ? 'mdi-check' : 'mdi-plus' }}</v-icon></i>{{ $t(adding ? 'common.done' : 'common.add') }}</button>
    </div>
    <v-autocomplete
      v-if="adding"
      v-model:search="search"
      :model-value="null"
      :items="left"
      item-title="name"
      item-value="id"
      :label="label"
      prepend-inner-icon="mdi-magnify"
      variant="outlined"
      density="comfortable"
      hide-details
      autofocus
      class="mt-2"
      @update:model-value="add"
    >
      <template #item="{ props: itemProps, item }">
        <v-list-item v-bind="itemProps">
          <template #prepend>
            <v-avatar size="30" :color="kindColor(item.type)" class="mr-3">
              <v-img v-if="item.image_url" :src="`/uploads/${item.image_url}`" cover />
              <v-icon v-else size="17">{{ iconFor(item.type) }}</v-icon>
            </v-avatar>
          </template>
        </v-list-item>
      </template>
      <template #no-data>
        <SharedCreateFromSearch :search="search" type="NPC" @created="add($event.id)" />
      </template>
    </v-autocomplete>
  </div>
</template>

<script setup lang="ts">
import { kindColor } from '~/utils/entityColors'
import { ENTITY_PREVIEW_CONFIG } from '~/utils/entityPreview'
import { toPreviewType } from '~/stores/entityTabs'

/** Who (and what) is in it, as pictures: × takes one out, + looks for more */
const props = defineProps<{ items: { id: number, name: string, type: string, image_url?: string | null }[], label: string }>()
const ids = defineModel<number[]>({ required: true })
const adding = ref(false)
const search = ref('')
const byId = computed(() => new Map(props.items.map(i => [i.id, i])))
const picked = computed(() => ids.value.flatMap(id => byId.value.get(id) ?? []))
const left = computed(() => props.items.filter(i => !ids.value.includes(i.id)))
function add(id: number | null) {
  if (id && !ids.value.includes(id)) ids.value = [...ids.value, id]
  search.value = ''
}
function iconFor(type: string) {
  const p = toPreviewType(type)
  return p ? ENTITY_PREVIEW_CONFIG[p].icon : 'mdi-link'
}
</script>

<style scoped>
.faces {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.faces__one {
  position: relative;
}
.faces__off {
  position: absolute;
  top: -3px;
  right: 0;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  cursor: pointer;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 50%;
  opacity: 0;
}
.faces__one:hover .faces__off,
.faces__off:focus-visible {
  opacity: 1;
}
@media (hover: none) {
  .faces__off {
    opacity: 1;
  }
}
.faces__add {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: center;
  width: 60px;
  height: max-content;
  font-size: 13px;
  cursor: pointer;
  opacity: 0.8;
}
.faces__add > i {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border: 2px dashed rgba(var(--v-theme-on-surface), 0.32);
  border-radius: 50%;
}
.faces__add:hover {
  opacity: 1;
}
</style>
