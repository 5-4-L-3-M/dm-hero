<template>
  <v-dialog :model-value="modelValue" max-width="460" @update:model-value="emit('update:modelValue', $event)">
    <v-card :title="$t('cards.slotsTitle')" :subtitle="$t('cards.slotsHint')">
      <v-card-text>
        <div v-for="(s, i) in list" :key="i" class="d-flex align-center ga-1 mb-2">
          <input v-model="s.color" type="color" class="slot-color" :aria-label="$t('cards.color')" />
          <v-text-field v-model="s.label" density="compact" variant="outlined" hide-details maxlength="24" />
          <v-btn icon="mdi-arrow-up" size="small" variant="text" :disabled="!i" :aria-label="$t('cards.up')" @click="move(i, -1)" />
          <v-btn icon="mdi-arrow-down" size="small" variant="text" :disabled="i === list.length - 1" :aria-label="$t('cards.down')" @click="move(i, 1)" />
          <v-btn icon="mdi-close" size="small" variant="text" :disabled="list.length === 1" :aria-label="$t('common.delete')" @click="list.splice(i, 1)" />
        </div>
        <v-btn size="small" variant="tonal" prepend-icon="mdi-plus" :disabled="list.length >= MAX_CARD_SLOTS" @click="list.push({ key: '', label: '', color: '#d19a2a' })">{{ $t('cards.addSlot') }}</v-btn>
        <p class="text-body-small text-medium-emphasis mt-3 mb-0">{{ $t('cards.slotsSafe') }}</p>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="emit('update:modelValue', false)">{{ $t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" @click="save">{{ $t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { MAX_CARD_SLOTS, type CardSlot } from '~~/types/cards'

/** Name, colour and order the lines every person's card has. */
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const store = useCardsStore()
const list = ref<CardSlot[]>([])
const saving = ref(false)
watch(() => props.modelValue, (open) => {
  if (open) list.value = store.slots.map(s => ({ ...s }))
}, { immediate: true })
function move(i: number, by: number) {
  const [s] = list.value.splice(i, 1)
  list.value.splice(i + by, 0, s!)
}
async function save() {
  saving.value = true
  try {
    await store.saveSlots(list.value)
    emit('update:modelValue', false)
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.slot-color {
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
</style>
