<template>
  <div>
    <div class="bhead">
      <input :value="board.name" class="bare bname" maxlength="60" :aria-label="$t('bigWorld.board.name')" @change="rename" @keydown.enter="($event.target as HTMLInputElement).blur()" />
      <v-switch :model-value="board.for_players" :label="$t('bigWorld.board.forPlayers')" color="success" density="compact" hide-details class="flex-grow-0" @update:model-value="store.change('boards', board.id, { for_players: !!$event })" />
      <template v-if="board.for_players">
        <v-btn size="small" variant="text" icon="mdi-monitor-eye" :title="$t('bigWorld.board.onStream')" :href="streamUrl" target="_blank" />
        <v-btn size="small" variant="text" icon="mdi-content-copy" :title="$t('bigWorld.board.copyLink')" @click="copy" />
      </template>
      <v-spacer />
      <v-menu :close-on-content-click="false">
        <template #activator="{ props: menu }">
          <v-btn v-bind="menu" icon="mdi-cog-outline" size="small" variant="text" :title="$t('bigWorld.board.settings')" />
        </template>
        <v-card class="pa-3" width="260" border elevation="8">
          <div class="d-flex flex-wrap ga-1 mb-2">
            <v-btn v-for="i in BOARD_ICONS" :key="i" :icon="i" size="small" :variant="board.icon === i ? 'flat' : 'text'" :aria-label="i" @click="store.change('boards', board.id, { icon: i })" />
          </div>
          <div class="d-flex ga-2 mb-2">
            <button v-for="c in BOX_COLORS" :key="c" type="button" class="bare dot" :class="{ 'dot--on': board.color === c }" :style="{ background: c }" :aria-label="c" @click="store.change('boards', board.id, { color: c })" />
          </div>
          <v-btn size="small" variant="text" color="error" prepend-icon="mdi-delete-outline" @click="removing = true">{{ $t('bigWorld.board.remove') }}</v-btn>
        </v-card>
      </v-menu>
      <v-btn color="primary" variant="flat" size="small" prepend-icon="mdi-plus" @click="add">{{ $t('bigWorld.board.addCard') }}</v-btn>
    </div>

    <draggable :model-value="board.cards" item-key="id" :animation="160" class="pins" @update:model-value="(list: BoardCard[]) => store.orderCards(board, list)">
      <template #item="{ element: c }: { element: BoardCard }">
        <QuestsPoster :title="c.title" :text="plain(c.body)" :color="board.color" :icon="board.icon" :image="c.image_url" :reward="c.reward" :status="c.state" :statuses="states" :dim="c.state === 'done'" @open="reading = c" @status="store.changeCard(c, { state: $event as CardState })" />
      </template>
    </draggable>
    <button v-if="!board.cards.length" type="button" class="bare empty" @click="add"><v-icon size="40" class="mb-2">{{ board.icon }}</v-icon><br />{{ $t('bigWorld.board.empty') }}</button>

    <!-- To read; the pencil turns it into the form -->
    <v-dialog :model-value="!!reading" max-width="520" scrollable @update:model-value="reading = null">
      <v-card v-if="reading">
        <v-img v-if="reading.image_url" :src="`/uploads/${reading.image_url}`" height="260" cover position="top" class="flex-grow-0" />
        <v-card-title class="d-flex align-center ga-2 text-wrap">
          <span class="flex-grow-1">{{ reading.title }}</span>
          <SharedStatusPill :model-value="reading.state" :options="states" @update:model-value="store.changeCard(reading!, { state: $event as CardState })" />
        </v-card-title>
        <v-card-text>
          <SharedFormattedText v-if="reading.body" :text="reading.body" class="mb-3" />
          <div v-if="reading.reward" class="pin__reward"><v-icon size="18">mdi-treasure-chest</v-icon>{{ reading.reward }}</div>
          <div v-if="reading.entity_id && reading.entity_type && reading.entity_name" class="mt-3"><SharedEntityLink :id="reading.entity_id" pill :type="reading.entity_type" :name="reading.entity_name" /></div>
        </v-card-text>
        <v-card-actions>
          <v-btn variant="tonal" prepend-icon="mdi-pencil" @click="edit(reading)">{{ $t('common.edit') }}</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="reading = null">{{ $t('common.close') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <v-dialog v-model="open" max-width="520">
      <v-card :title="editing ? $t('common.edit') : $t('bigWorld.board.addCard')">
        <v-card-text>
          <div class="d-flex ga-4 mb-3">
            <button type="button" class="bare pic" :aria-label="$t('playerBoard.changePicture')" @click="picking = true">
              <img v-if="picture" :src="`/uploads/${picture}`" alt="" /><v-icon v-else size="34">mdi-image-plus</v-icon>
              <span class="pic__swap"><v-icon size="16">mdi-pencil</v-icon></span>
            </button>
            <div class="flex-grow-1">
              <v-text-field v-model="form.title" :label="$t('bigWorld.board.cardTitle')" variant="outlined" density="comfortable" autofocus class="mb-3" hide-details />
              <v-text-field v-model="form.reward" :label="$t('bigWorld.board.reward')" prepend-inner-icon="mdi-treasure-chest" variant="outlined" density="comfortable" hide-details />
            </div>
          </div>
          <SharedTextArea v-model="form.body" :label="$t('bigWorld.board.cardText')" variant="outlined" auto-grow rows="3" hide-details class="mb-3" />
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
    <BoardPicker v-model="picking" :title="$t('playerBoard.picker.other')" :campaign-id="store.campaignId" @pick="picked" />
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
import type { PickedPicture } from '~/components/board/Picker.vue'
import { CARD_STATES, type Board, type BoardCard, type CardState } from '~~/types/bigWorld'

/** One of the DM's own boards (wanted, missing, jobs): cards to drag, and a switch that lets the stream show it */
const props = defineProps<{ board: Board }>()
const emit = defineEmits<{ removed: [] }>()
const store = useWorldStore()
const story = useStoryBoardStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()

const BOARD_ICONS = ['mdi-bulletin-board', 'mdi-account-search', 'mdi-skull', 'mdi-hammer-wrench', 'mdi-sword', 'mdi-ship-wheel', 'mdi-email-outline', 'mdi-gavel', 'mdi-paw', 'mdi-star']
const STATE_LOOKS: Record<CardState, { icon: string, color: string }> = { open: { icon: 'mdi-circle-outline', color: '#4f8fe0' }, taken: { icon: 'mdi-hand-back-right', color: '#d19a2a' }, done: { icon: 'mdi-check-circle', color: '#3fa777' } }
const states = computed(() => CARD_STATES.map(key => ({ key, label: t(`bigWorld.board.${key}`), ...STATE_LOOKS[key] })))
const plain = (body: string) => body.replace(/[*_`>#[\]]+/g, '').replace(/\s+/g, ' ').trim()

const readingId = ref<number | null>(null)
const reading = computed({
  get: () => props.board.cards.find(c => c.id === readingId.value) ?? null,
  set: c => (readingId.value = c?.id ?? null),
})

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
const form = ref({ title: '', body: '', reward: '', entity_id: null as number | null, image: null as string | null })
function edit(c: BoardCard | null) {
  reading.value = null
  editing.value = c
  form.value = { title: c?.title ?? '', body: c?.body ?? '', reward: c?.reward ?? '', entity_id: c?.entity_id ?? null, image: c?.image ?? null }
  open.value = true
}
const picture = computed(() => form.value.image ?? (form.value.entity_id ? story.entityById(form.value.entity_id)?.image_url ?? null : null))
/** A new card starts with whose picture is on it */
const picking = ref(false)
function add() {
  edit(null)
  open.value = false
  picking.value = true
}
function picked(p: PickedPicture) {
  form.value.entity_id = p.entity_id ?? (p.image ? form.value.entity_id : null)
  form.value.image = p.entity_id ? null : p.image
  if (!form.value.title.trim()) form.value.title = p.name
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
.bhead {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 16px;
}
.pins {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 22px 18px;
}
.pic {
  position: relative;
  display: grid;
  flex: none;
  width: 112px;
  height: 112px;
  background: rgba(var(--v-theme-on-surface), 0.07);
  border-radius: 12px;
  place-items: center;
}
.pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
  border-radius: inherit;
}
.pic:hover {
  box-shadow: 0 0 0 3px rgb(var(--v-theme-primary));
}
.pic__swap {
  position: absolute;
  right: 6px;
  bottom: 6px;
  display: grid;
  width: 28px;
  height: 28px;
  color: #fff;
  background: rgba(0, 0, 0, 0.6);
  border-radius: 50%;
  place-items: center;
}
.pin__reward {
  display: flex;
  gap: 6px;
  align-items: center;
  font-weight: 600;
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
