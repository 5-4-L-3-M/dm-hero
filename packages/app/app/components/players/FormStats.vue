<template>
  <!-- What they can do in the shape they're in; nothing in their own -->
  <v-sheet v-if="form" border rounded="lg" class="pa-3">
    <StatblockView v-if="block" :key="form.id" :block="block" :name="form.name" compact in-fight />
  </v-sheet>
</template>

<script setup lang="ts">
import type { StatBlock } from '~~/types/statblock'

const props = defineProps<{ id: number }>()
const party = usePartyStore()
const form = computed(() => party.byId(props.id)?.forms.find(f => f.on))
const block = ref<StatBlock | null>(null)
watch(() => form.value && [form.value.id, form.value.ac, form.value.own_bar, form.value.hp_max].join(), async (now) => {
  if (!now) {
    block.value = null
    return
  }
  const got = await $fetch<{ block: StatBlock }>(`/api/player-forms/${form.value!.id}` as string).catch(() => null)
  if (form.value && [form.value.id, form.value.ac, form.value.own_bar, form.value.hp_max].join() === now) block.value = got?.block ?? null
}, { immediate: true })
</script>
