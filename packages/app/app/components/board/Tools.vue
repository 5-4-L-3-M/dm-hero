<template>
  <!-- What players see of one card, and everything you can do with it -->
  <div class="tools" @pointerdown.stop>
    <div class="tools__row">
      <button v-for="p in parts" :key="p" type="button" class="bare part" :class="{ 'part--on': card[`show_${p}`] }" :aria-pressed="card[`show_${p}`]" @click="set({ [`show_${p}`]: !card[`show_${p}`] })">
        <v-icon size="18">{{ card[`show_${p}`] ? 'mdi-eye' : 'mdi-eye-off' }}</v-icon>{{ $t(card.kind === 'missing' && p === 'info' ? 'playerBoard.lastSeen' : words && p === 'amount' ? 'playerBoard.reward' : `playerBoard.parts.${p}`) }}
      </button>
      <template v-if="card.kind === 'photo'">
        <button v-for="p in ['pin', 'paper'] as const" :key="p" type="button" class="bare part" :class="{ 'part--on': !card[`no_${p}`] }" :aria-pressed="!card[`no_${p}`]" @click="set({ [`no_${p}`]: !card[`no_${p}`] })">
          <v-icon size="18">{{ card[`no_${p}`] ? 'mdi-eye-off' : 'mdi-eye' }}</v-icon>{{ $t(`playerBoard.parts.${p}`) }}
          <v-tooltip activator="parent" location="top">{{ $t(`playerBoard.${p}Hint`) }}</v-tooltip>
        </button>
      </template>
      <button type="button" class="bare part part--me" :class="{ 'part--mine': card.only_me }" :aria-pressed="card.only_me" @click="set({ only_me: !card.only_me })">
        <v-icon size="18">{{ card.only_me ? 'mdi-eye-off' : 'mdi-eye' }}</v-icon>{{ $t(card.only_me ? 'playerBoard.onlyYou' : 'playerBoard.players') }}
        <v-tooltip activator="parent" location="top">{{ $t(card.only_me ? 'playerBoard.onlyYouHint' : 'playerBoard.playersHint') }}</v-tooltip>
      </button>
      <span class="tools__line" />
      <div v-if="pictured" class="kinds">
        <button v-for="k in KINDS" :key="k.key" type="button" class="bare kind" :class="{ 'kind--on': card.kind === k.key }" :aria-pressed="card.kind === k.key" :aria-label="$t(`playerBoard.tools.${k.key}`)" @click="set({ kind: k.key })">
          <v-icon size="20">{{ k.icon }}</v-icon><v-tooltip activator="parent" location="top">{{ $t(`playerBoard.as.${k.key}`) }}</v-tooltip>
        </button>
      </div>
      <button v-if="words" type="button" class="bare part part--me" :class="{ 'part--on': card.stamp }" :aria-pressed="!!card.stamp" @click="set({ stamp: card.stamp ? null : words.stamp })">
        <v-icon size="18">mdi-stamper</v-icon>{{ $t('playerBoard.stamp') }}
      </button>
      <v-btn v-for="a in actions" :key="a.key" :icon="a.icon" size="small" variant="text" :color="a.on ? 'primary' : undefined" :aria-label="$t(`playerBoard.do.${a.key}`)" @click="a.run()">
        <v-icon size="20">{{ a.icon }}</v-icon>
        <v-tooltip activator="parent" location="top">{{ $t(`playerBoard.do.${a.key}`) }}</v-tooltip>
      </v-btn>
    </div>

    <div v-if="editing && card.kind !== 'page'" class="tools__form">
      <v-textarea v-if="card.kind === 'note'" v-model="form.title" :placeholder="$t('playerBoard.noteText')" autofocus rows="2" auto-grow max-rows="8" variant="outlined" density="compact" hide-details @blur="save" @keydown.esc.stop="done" @keydown.ctrl.enter="done" />
      <template v-else>
        <div v-if="words" class="d-flex ga-2">
          <v-text-field v-model="form.head" :label="$t('playerBoard.headline')" :placeholder="words.head" persistent-placeholder maxlength="40" variant="outlined" density="compact" hide-details @blur="save" @keydown.enter="done" @keydown.esc.stop="done" />
          <v-text-field v-model="form.stamp" :label="$t('playerBoard.stamp')" :placeholder="words.stamp" maxlength="20" variant="outlined" density="compact" hide-details @blur="save" @keydown.enter="done" @keydown.esc.stop="done" />
        </div>
        <v-text-field v-model="form.title" :label="$t('playerBoard.parts.name')" :autofocus="card.kind !== 'money'" variant="outlined" density="compact" hide-details @blur="save" @keydown.enter="done" @keydown.esc.stop="done" />
        <v-text-field v-if="card.kind !== 'photo'" v-model="form.amount" :label="$t(card.kind === 'missing' ? 'playerBoard.reward' : 'playerBoard.parts.amount')" :placeholder="$t('playerBoard.amountHint')" :autofocus="card.kind === 'money'" variant="outlined" density="compact" hide-details @blur="save" @keydown.enter="done" @keydown.esc.stop="done" />
        <v-textarea v-model="form.info" :label="$t(card.kind === 'missing' ? 'playerBoard.lastSeen' : 'playerBoard.parts.info')" rows="1" auto-grow max-rows="5" variant="outlined" density="compact" hide-details @blur="save" @keydown.esc.stop="done" />
      </template>
      <div class="tools__colors">
        <button v-for="c in NOTE_COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': card.color === c }" :style="{ background: c }" :aria-label="c" @click="set({ color: card.color === c && card.kind !== 'note' ? null : c })" />
        <v-btn v-if="pictured" size="small" variant="text" prepend-icon="mdi-image-edit" @click="$emit('picture')">{{ $t('playerBoard.changePicture') }}</v-btn>
        <v-spacer />
        <v-btn size="small" variant="tonal" color="primary" @click="done">{{ $t('common.done') }}</v-btn>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { cardName, NOTE_COLORS, PARTS_OF, POSTER_WORDS, type PlayerCard } from '~~/types/player-board'

const props = defineProps<{ card: PlayerCard, boardId: number | null }>()
const emit = defineEmits<{ remove: [], picture: [] }>()
const editing = defineModel<boolean>('editing', { default: false })
const store = usePlayerBoardStore()

const KINDS = [{ key: 'photo', icon: 'mdi-image' }, { key: 'wanted', icon: 'mdi-account-alert' }, { key: 'missing', icon: 'mdi-account-search' }] as const
const words = computed(() => (props.card.kind === 'wanted' || props.card.kind === 'missing' ? POSTER_WORDS[props.card.kind] : null))
const pictured = computed(() => !['note', 'money', 'page'].includes(props.card.kind))
const set = (patch: Partial<PlayerCard>) => store.changeCard(props.card.id, patch)
const parts = computed(() => PARTS_OF[props.card.kind].filter(p => p === 'picture' ? !!(props.card.image ?? props.card.entity_image) : p === 'name' ? !!cardName(props.card) : !!props.card[p]))

const onBoard = computed(() => props.card.board_id !== null)
const actions = computed(() => [
  // A page is written in one place: its document
  props.card.kind === 'page'
    ? { key: 'edit', icon: 'mdi-pencil', on: false, run: () => void navigateTo({ path: '/library', query: { page: props.card.document_id } }) }
    : { key: 'edit', icon: 'mdi-pencil', on: editing.value, run: () => (editing.value ? done() : (editing.value = true)) },
  ...(onBoard.value
    ? [
        { key: props.card.pinned ? 'unpin' : 'pin', icon: props.card.pinned ? 'mdi-lock' : 'mdi-lock-open-variant-outline', on: props.card.pinned, run: () => set({ pinned: !props.card.pinned }) },
        { key: 'deck', icon: 'mdi-tray-arrow-down', on: false, run: () => store.toDeck(props.card.id) },
      ]
    : props.boardId ? [{ key: 'board', icon: 'mdi-tray-arrow-up', on: false, run: () => set({ board_id: props.boardId }) }] : []),
  { key: 'remove', icon: 'mdi-delete-outline', on: false, run: () => emit('remove') },
])

const form = reactive({ title: '', info: '', amount: '', head: '', stamp: '' })
watch(() => [props.card.id, props.card.stamp, props.card.kind, editing.value], () => {
  form.title = cardName(props.card)
  form.info = props.card.info ?? ''
  form.amount = props.card.amount ?? ''
  form.head = props.card.head ?? ''
  form.stamp = props.card.stamp ?? ''
}, { immediate: true })
/** Only what was typed: a name nobody touched keeps following the entry */
function save() {
  const patch: Partial<PlayerCard> = {}
  if (form.title.trim() !== cardName(props.card)) patch.title = form.title.trim() || null
  if (form.info.trim() !== (props.card.info ?? '')) patch.info = form.info.trim()
  if (form.amount.trim() !== (props.card.amount ?? '')) patch.amount = form.amount.trim() || null
  for (const f of ['head', 'stamp'] as const) if (form[f].trim() !== (props.card[f] ?? '')) patch[f] = form[f].trim() || null
  if (Object.keys(patch).length) set(patch)
}
function done() {
  save()
  editing.value = false
}
onBeforeUnmount(() => {
  if (editing.value && props.card.kind !== 'page' && store.cards.some(c => c.id === props.card.id)) save()
})
</script>

<style scoped>
.kinds {
  display: flex;
  padding: 2px;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 9px;
}
.kind {
  display: grid;
  width: 34px;
  height: 30px;
  border-radius: 7px;
  opacity: 0.65;
  place-items: center;
}
.kind:hover {
  opacity: 1;
}
.kind--on {
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  opacity: 1;
}
.tools {
  position: relative;
  width: max-content;
  max-width: 100%;
  padding: 5px;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-radius: 12px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
}
.tools__row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.tools__line {
  width: 1px;
  height: 24px;
  margin: 0 2px;
  background: rgba(var(--v-theme-on-surface), 0.2);
}
.part {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 7px 10px;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  border-radius: 8px;
  outline: 1px dashed rgba(var(--v-theme-on-surface), 0.35);
  outline-offset: -1px;
  color: rgba(var(--v-theme-on-surface), 0.75);
}
.part:hover {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.part--on {
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-success), 0.28);
  outline: none;
}
.part--on:hover {
  background: rgba(var(--v-theme-success), 0.38);
}
.part--me {
  outline: none;
}
.part--mine {
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-warning), 0.28);
}
.tools__form {
  display: grid;
  gap: 8px;
  min-width: 320px;
  padding: 10px 5px 5px;
}
.tools__colors {
  display: flex;
  gap: 7px;
  align-items: center;
}
.dot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
}
.dot--on {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-surface)), 0 0 0 4px rgb(var(--v-theme-primary));
}
</style>
