<template>
  <v-autocomplete
    v-model="value"
    v-model:search="search"
    :items="items"
    item-title="name"
    item-value="id"
    :label="label"
    variant="outlined"
    density="comfortable"
    clearable
    hide-details
  >
    <template #prepend-inner>
      <img v-if="picked?.image_url" :src="`/uploads/${picked.image_url}`" alt="" class="edit-thumb" />
      <v-icon v-else :style="{ color: tone(color), opacity: 1 }">{{ icon }}</v-icon>
    </template>
    <template #item="{ props: itemProps, item }">
      <v-list-item v-bind="itemProps">
        <template #prepend>
          <v-avatar size="30" :color="kindColor(item.type)" class="mr-3">
            <v-img v-if="item.image_url" :src="`/uploads/${item.image_url}`" cover />
            <v-icon v-else size="17">{{ icon }}</v-icon>
          </v-avatar>
        </template>
      </v-list-item>
    </template>
    <template v-if="createType" #no-data>
      <SharedCreateFromSearch :search="search" :type="createType" @created="value = $event.id" />
    </template>
  </v-autocomplete>
</template>

<script setup lang="ts">
import { kindColor } from '~/utils/entityColors'

export interface PickEntity { id: number, name: string, type?: string, image_url?: string | null }
/** Choose one entry; the chosen one shows its picture. A name that matches nothing can be made right there. */
const props = defineProps<{ items: PickEntity[], label: string, icon: string, color: string, createType?: 'NPC' | 'Location' }>()
const value = defineModel<number | null>({ required: true })
const search = ref('')
const tone = useThemeTone()
const picked = computed(() => props.items.find(i => i.id === value.value))
</script>
