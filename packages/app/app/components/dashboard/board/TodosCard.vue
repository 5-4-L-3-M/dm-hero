<template>
  <div class="d-flex flex-column h-100">
    <label class="todo-add">
      <v-icon size="17">mdi-plus</v-icon>
      <input v-model="text" class="bare" :placeholder="$t('dashboardBoards.cards.todos.add')" @keyup.enter="add" />
    </label>
    <FitList v-if="notes.pendingNotes.length && !card.full" v-slot="{ item: n }" :items="notes.pendingNotes" :row="30" :key-of="n => n.id">
      <v-checkbox-btn :model-value="false" density="compact" class="flex-grow-0" @update:model-value="notes.toggleCompleted(n.id)" />
      <span class="todo__text">{{ n.content }}</span>
    </FitList>
    <template v-else>
      <div v-for="n in notes.pendingNotes" :key="n.id" class="todo d-flex align-start">
        <v-checkbox-btn :model-value="false" density="compact" class="flex-grow-0" @update:model-value="notes.toggleCompleted(n.id)" />
        <span class="text-body-medium pt-2 flex-grow-1">{{ n.content }}</span>
      </div>
      <div v-if="!notes.pendingNotes.length" class="text-body-medium text-medium-emphasis">{{ $t('dashboard.notes.allDone') }}</div>
      <v-btn v-if="notes.completedCount" size="small" variant="text" to="/notes" class="mt-2 align-self-start">{{ $t('dashboardBoards.cards.todos.done', { count: notes.completedCount }) }}</v-btn>
    </template>
  </div>
</template>

<script setup lang="ts">
import FitList from './FitList.vue'

/** The campaign to-do list (the Notes page): tick things off, add new ones. */
const card = useBoardCard()
const props = defineProps<{ campaignId: number }>()
const notes = useNotesStore()
const text = ref('')
watch(() => props.campaignId, id => notes.fetchNotes(id), { immediate: true })
async function add() {
  const v = text.value.trim()
  if (!v) return
  text.value = ''
  await notes.addNote(props.campaignId, v)
}
</script>

<style scoped>
.todo-add {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  margin-bottom: 4px;
  padding: 0 6px;
  flex-shrink: 0;
  border-radius: 8px;
  color: rgba(var(--v-theme-on-surface), 0.6);
  background: rgba(var(--v-theme-on-surface), 0.05);
}
.todo-add input {
  flex: 1;
  min-width: 0;
  outline: none;
  font-size: 0.8125rem;
  color: rgb(var(--v-theme-on-surface));
}
.todo__text {
  min-width: 0;
  font-size: 0.8125rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.todo {
  white-space: pre-line;
}
</style>
