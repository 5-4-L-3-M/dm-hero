<template>
  <div v-if="notes.length || canAdd" class="not-yet">
    <div v-for="n in onlyAdd ? [] : notes" :key="n.id" class="not-yet__note">
      <v-icon size="16" color="error">mdi-hand-back-left</v-icon>
      <input
        :value="n.text"
        class="bare not-yet__text"
        :title="n.text"
        :aria-label="$t('notYet.title')"
        maxlength="500"
        @keydown.enter="($event.target as HTMLInputElement).blur()"
        @change="change(n, ($event.target as HTMLInputElement).value)"
      />
      <v-btn icon="mdi-close" size="x-small" variant="text" density="comfortable" :title="$t('notYet.remove')" @click="store.removeNotYet(n.id)" />
    </div>
    <input
      v-if="canAdd"
      v-model="text"
      class="bare not-yet__add"
      :placeholder="$t('notYet.add')"
      maxlength="500"
      @keydown.enter="add"
      @blur="add"
    />
  </div>
</template>

<script setup lang="ts">
import type { NotYet } from '~~/types/cards'

/** "Not yet": things this person or place mustn't give away. Red edge, right where you're looking. */
const props = defineProps<{ entityId: number, canAdd?: boolean, /** The list itself stands somewhere else on the page */ onlyAdd?: boolean }>()
const store = useCardsStore()
const campaign = useCampaignStore()
onMounted(() => store.load(campaign.activeCampaignIdNumber))
const notes = computed(() => store.notYetOf(props.entityId))
const text = ref('')

async function add() {
  const said = text.value.trim()
  if (!said) return
  text.value = ''
  await store.addNotYet(props.entityId, said)
}
function change(n: NotYet, value: string) {
  if (value.trim()) store.editNotYet(n, value.trim())
  else store.removeNotYet(n.id)
}
</script>

<style scoped>
.not-yet {
  display: grid;
  gap: 4px;
}
.not-yet__note {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 3px 4px 3px 8px;
  border-radius: 8px;
  background: rgba(var(--v-theme-error), 0.1);
}
.not-yet__text {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  text-overflow: ellipsis;
}
.not-yet__add {
  padding: 2px 8px;
  font-size: 13px;
  border: 1px dashed rgba(var(--v-theme-error), 0.45);
  border-radius: 8px;
}
.not-yet__text:focus,
.not-yet__add:focus {
  outline: 1px solid rgba(var(--v-theme-error), 0.6);
  border-radius: 4px;
}
</style>
