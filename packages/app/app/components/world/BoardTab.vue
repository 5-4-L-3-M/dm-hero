<template>
  <div>
    <div class="d-flex align-center flex-wrap ga-2 mb-3">
      <v-icon :color="board.color" size="26">{{ board.icon }}</v-icon>
      <input :value="board.name" class="bare bname" maxlength="60" :aria-label="$t('bigWorld.board.name')" @change="rename" @keydown.enter="($event.target as HTMLInputElement).blur()" />
      <v-spacer />
      <v-switch :model-value="board.for_players" :label="$t('bigWorld.board.forPlayers')" color="success" density="compact" hide-details @update:model-value="store.change('boards', board.id, { for_players: !!$event })" />
      <v-btn v-if="board.for_players" size="small" variant="tonal" prepend-icon="mdi-monitor-eye" :href="streamUrl" target="_blank">{{ $t('bigWorld.board.onStream') }}</v-btn>
      <v-btn v-if="board.for_players" size="small" variant="text" icon="mdi-content-copy" :title="$t('bigWorld.board.copyLink')" @click="copy" />
      <v-menu :close-on-content-click="false">
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-palette-outline" size="small" variant="text" :title="$t('bigWorld.board.look')" />
        </template>
        <v-card class="pa-3" width="260" border elevation="8">
          <div class="d-flex flex-wrap ga-1 mb-2">
            <v-btn v-for="i in BOARD_ICONS" :key="i" :icon="i" size="small" :variant="board.icon === i ? 'flat' : 'text'" :aria-label="i" @click="store.change('boards', board.id, { icon: i })" />
          </div>
          <div class="d-flex ga-2">
            <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': board.color === c }" :style="{ background: c }" :aria-label="c" @click="store.change('boards', board.id, { color: c })" />
          </div>
        </v-card>
      </v-menu>
      <v-btn icon="mdi-delete-outline" size="small" variant="text" :title="$t('bigWorld.board.remove')" @click="removing = true" />
      <v-btn color="primary" variant="flat" prepend-icon="mdi-plus" @click="edit(null)">{{ $t('bigWorld.board.addCard') }}</v-btn>
    </div>

    <draggable :model-value="board.cards" item-key="id" :animation="160" class="pins" @update:model-value="(list: BoardCard[]) => store.orderCards(board, list)">
      <template #item="{ element: c }: { element: BoardCard }">
        <article class="pin" :class="`pin--${c.state}`" :style="{ '--pin': board.color }" tabindex="0" @click="edit(c)" @keydown.enter="edit(c)">
          <v-img v-if="c.image_url" :src="`/uploads/${c.image_url}`" height="130" cover position="top" class="pin__pic" />
          <div class="pin__title">{{ c.title }}</div>
          <SharedFormattedText v-if="c.body" :text="c.body" class="pin__body" />
          <div v-if="c.reward" class="pin__reward"><v-icon size="16">mdi-treasure-chest</v-icon>{{ c.reward }}</div>
          <div class="pin__foot" @click.stop>
            <SharedEntityLink v-if="c.entity_id && c.entity_type && c.entity_name" :id="c.entity_id" :type="c.entity_type" :name="c.entity_name" />
            <v-spacer />
            <button type="button" class="bare pin__state" :title="$t('bigWorld.board.nextState')" @click="store.changeCard(c, { state: next(c.state) })">
              <v-icon size="15">{{ STATE_ICONS[c.state] }}</v-icon>{{ $t(`bigWorld.board.${c.state}`) }}
            </button>
          </div>
        </article>
      </template>
    </draggable>
    <button v-if="!board.cards.length" type="button" class="bare empty" @click="edit(null)">{{ $t('bigWorld.board.empty') }}</button>

    <v-dialog v-model="open" max-width="520">
      <v-card :title="editing ? $t('common.edit') : $t('bigWorld.board.addCard')">
        <v-card-text>
          <v-text-field v-model="form.title" :label="$t('bigWorld.board.cardTitle')" variant="outlined" density="comfortable" autofocus class="mb-3" hide-details />
          <SharedTextArea v-model="form.body" :label="$t('bigWorld.board.cardText')" variant="outlined" auto-grow rows="3" hide-details class="mb-3" />
          <v-text-field v-model="form.reward" :label="$t('bigWorld.board.reward')" prepend-inner-icon="mdi-treasure-chest" variant="outlined" density="comfortable" hide-details class="mb-3" />
          <v-autocomplete v-model="form.entity_id" :items="story.entities" item-title="name" item-value="id" :label="$t('bigWorld.board.about')" :hint="$t('bigWorld.board.aboutHint')" persistent-hint clearable variant="outlined" density="comfortable" />
        </v-card-text>
        <v-card-actions>
          <v-btn v-if="editing" color="error" variant="text" @click="removeCard">{{ $t('common.delete') }}</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="open = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :disabled="!form.title.trim()" @click="save">{{ $t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="removing" max-width="400">
      <v-card :title="$t('bigWorld.board.remove')" :text="$t('bigWorld.board.removeText', { name: board.name, n: board.cards.length })">
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="removing = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" variant="flat" @click="removeBoard">{{ $t('common.delete') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import draggable from 'vuedraggable'
import { BOX_COLORS } from '~/utils/tonight'
import { CARD_STATES, type Board, type BoardCard, type CardState } from '~~/types/bigWorld'

/** One of the DM's own boards (wanted, missing, jobs): cards to drag, and a switch that lets the stream show it */
const props = defineProps<{ board: Board }>()
const emit = defineEmits<{ removed: [] }>()
const store = useWorldStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const BOARD_ICONS = ['mdi-bulletin-board', 'mdi-account-search', 'mdi-skull', 'mdi-hammer-wrench', 'mdi-sword', 'mdi-ship-wheel', 'mdi-email-outline', 'mdi-gavel', 'mdi-paw', 'mdi-star']
const STATE_ICONS: Record<CardState, string> = { open: 'mdi-circle-outline', taken: 'mdi-hand-back-right', done: 'mdi-check-circle' }
const next = (s: CardState) => CARD_STATES[(CARD_STATES.indexOf(s) + 1) % CARD_STATES.length]!

const streamUrl = computed(() => `/display/board?campaign=${store.campaignId}&board=${props.board.id}`)
async function copy() {
  await navigator.clipboard.writeText(new URL(streamUrl.value, location.origin).href)
  snackbar.success(t('bigWorld.board.copied'))
}
function rename(e: Event) {
  const box = e.target as HTMLInputElement
  if (box.value.trim()) store.change('boards', props.board.id, { name: box.value.trim() })
  else box.value = props.board.name
}

const open = ref(false)
const editing = ref<BoardCard | null>(null)
const form = ref({ title: '', body: '', reward: '', entity_id: null as number | null })
function edit(c: BoardCard | null) {
  editing.value = c
  form.value = { title: c?.title ?? '', body: c?.body ?? '', reward: c?.reward ?? '', entity_id: c?.entity_id ?? null }
  open.value = true
}
async function save() {
  if (editing.value) await store.changeCard(editing.value, form.value)
  else await store.addCard(props.board.id, form.value)
  open.value = false
}
async function removeCard() {
  if (editing.value) await store.removeCard(editing.value)
  open.value = false
}
const removing = ref(false)
async function removeBoard() {
  removing.value = false
  await store.remove('boards', props.board.id)
  emit('removed')
}
</script>

<style scoped>
.bname {
  min-width: 120px;
  max-width: 320px;
  padding: 2px 6px;
  font-size: 22px;
  font-weight: 700;
  border-radius: 6px;
}
.bname:hover,
.bname:focus {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  cursor: pointer;
}
.dot--on {
  outline: 2px solid rgb(var(--v-theme-on-surface));
  outline-offset: 2px;
}
.pins {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  align-items: start;
  gap: 14px;
}
.pin {
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  border-top: 4px solid var(--pin);
  background: rgb(var(--v-theme-surface));
  cursor: grab;
}
.pin:hover,
.pin:focus-visible {
  border-color: var(--pin);
}
.pin--taken {
  border-top-style: dashed;
}
.pin--done {
  opacity: 0.45;
}
.pin__title {
  padding: 10px 12px 0;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.25;
}
.pin__body {
  padding: 4px 12px 0;
  font-size: 14px;
}
.pin__reward {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 12px 0;
  font-weight: 600;
  color: var(--pin);
}
.pin__foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px 10px;
  font-size: 13px;
}
.pin__state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 10px;
  background: rgba(var(--v-theme-on-surface), 0.08);
  cursor: pointer;
}
.empty {
  width: 100%;
  padding: 40px;
  text-align: center;
  opacity: 0.6;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  border-radius: 10px;
  cursor: pointer;
}
</style>
