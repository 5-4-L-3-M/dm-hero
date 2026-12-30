<template>
  <!-- The board itself, the tools under it and On deck. Cards go between them by dragging. -->
  <div class="desk" @dragover.prevent @drop.prevent="dropFile">
    <div class="frame" :style="{ '--ratio': store.ratio, '--rim': back.image ? '#17181c' : BOARD_RIM[back.look] }">
      <div ref="stage" class="stage" :class="{ 'stage--over': over === 'board', 'stage--string': stringing }" @pointerdown.self="pick(null)">
        <div class="pb" v-bind="boardBack(back)" @pointerdown="pick(null)" />
        <div class="sheet">
          <div v-for="c in cards" :key="c.id" class="slot" :class="{ 'slot--on': picked === c.id, 'slot--from': from === c.id, 'slot--fast': drag?.id === c.id, 'slot--still': c.pinned }" :style="placeOf(c)" role="button" tabindex="0" :aria-label="cardName(c) || $t(`playerBoard.tools.${c.kind}`)" @pointerdown="grabCard($event, c)" @dblclick="edit(c.id)" @keydown.enter.self="edit(c.id)">
            <BoardCard :card="c" :writing="picked === c.id && !stringing && drag?.id !== c.id" @caption="text => run(store.changeCard(c.id, { caption: text }))">
              <v-menu v-if="!stringing && !(c.kind === 'photo' && c.no_pin)" location="top" offset="6">
                <template #activator="{ props: menu }">
                  <button v-bind="menu" type="button" class="bare pin" :aria-label="$t('playerBoard.pinColor')" :title="$t('playerBoard.pinColor')" />
                </template>
                <BoardColors :now="c.pin" @pick="pin => run(store.changeCard(c.id, { pin }))" />
              </v-menu>
            </BoardCard>
            <template v-if="picked === c.id && !c.pinned && !stringing">
              <span class="grip grip--size" :title="$t('playerBoard.resize')" @pointerdown.stop="grabGrip($event, c, 'w')"><v-icon size="15">mdi-resize-bottom-right</v-icon></span>
              <span class="grip grip--turn" :title="$t('playerBoard.turn')" @pointerdown.stop="grabGrip($event, c, 'turn')"><v-icon size="15">mdi-rotate-right</v-icon></span>
            </template>
          </div>
          <svg class="pb-strings" :viewBox="`0 0 100 ${100 / store.ratio}`" preserveAspectRatio="none">
            <template v-for="s in ropes" :key="s.id">
              <path :d="s.d" :class="{ 'rope--on': rope?.id === s.id }" :style="{ stroke: s.color ?? undefined }" />
              <path :d="s.d" class="rope__grab" @click="rope = { id: s.id, at: [$event.clientX, $event.clientY] }" />
            </template>
          </svg>
        </div>
        <v-menu :model-value="!!rope" :target="rope?.at" location="top" offset="10" @update:model-value="open => !open && (rope = null)">
          <BoardColors v-if="rope" :now="ropes.find(s => s.id === rope!.id)?.color ?? null" @pick="color => run(store.colorString(rope!.id, color))">
            <v-btn size="small" variant="tonal" prepend-icon="mdi-content-cut" @click="run(store.cut(rope!.id))">{{ $t('playerBoard.cut') }}</v-btn>
          </BoardColors>
        </v-menu>
        <button v-if="!cards.length && !drag" type="button" class="bare empty" @click="$emit('find')"><v-icon size="40">mdi-image-plus</v-icon>{{ $t('playerBoard.empty') }}</button>
        <div v-if="stringing" class="hint"><v-icon size="18">mdi-vector-line</v-icon>{{ $t(from ? 'playerBoard.stringSecond' : 'playerBoard.stringFirst') }}<v-btn size="x-small" variant="tonal" @click="stringing = false">{{ $t('common.done') }}</v-btn></div>
        <button v-if="undo" type="button" class="bare hint hint--undo" @click="bringBack"><v-icon size="18">mdi-undo</v-icon>{{ $t('playerBoard.undo') }}</button>
      </div>
    </div>

    <!-- Its own line under the board: nothing on the board is ever covered -->
    <div class="bar">
      <BoardTools v-if="current && current.board_id !== null && !stringing" :key="current.id" v-model:editing="editing" :card="current" :board-id="boardId" @remove="remove(current)" @picture="choosePicture(current)" />
      <span v-else-if="cards.length && !stringing" class="bar__hint">{{ $t('playerBoard.pickHint') }}</span>
    </div>

    <div class="under">
      <div class="kit">
        <button v-for="k in kit" :key="k.key" type="button" class="bare tool" :class="{ 'tool--on': k.key === 'string' && stringing }" :style="{ '--c': tone(k.color) }" @click="k.run()"><v-icon size="28">{{ k.icon }}</v-icon>{{ $t(`playerBoard.tools.${k.key}`) }}</button>
      </div>
      <div ref="dock" class="dock" :class="{ 'dock--over': over === 'deck' }">
        <div class="dock__head"><v-icon size="18">mdi-eye-off</v-icon><b>{{ $t('playerBoard.deck') }}</b><small>{{ $t('playerBoard.deckHint') }}</small></div>
        <div class="dock__row">
          <v-menu v-for="c in store.deck" :key="c.id" :model-value="picked === c.id" :close-on-content-click="false" location="top" @update:model-value="open => !open && picked === c.id && pick(null)">
            <template #activator="{ props: menu }">
              <button :ref="(menu as Record<string, unknown>).ref as never" type="button" class="bare thumb" :class="[`thumb--${c.kind}`, { 'thumb--gone': drag?.id === c.id }]" :style="{ '--paper': c.color ?? '#f3ead6' }" :aria-label="cardName(c) || $t('playerBoard.noName')" @pointerdown="grabThumb($event, c)">
                <img v-if="cardImage(c)" :src="`/uploads/${cardImage(c)}`" alt="" draggable="false" />
                <template v-else-if="c.kind === 'page'"><v-icon size="24" color="#8a5f2a">mdi-script-text-outline</v-icon>{{ cardName(c) }}</template>
                <template v-else-if="c.kind === 'money'"><v-icon size="24" color="#c08a24">mdi-hand-coin</v-icon>{{ c.amount || cardName(c) }}</template>
                <template v-else>{{ cardName(c) || $t('playerBoard.emptyNote') }}</template>
                <v-tooltip activator="parent" location="top" :disabled="picked === c.id">
                  <span class="peek"><img v-if="cardImage(c)" :src="`/uploads/${cardImage(c)}`" alt="" />{{ cardName(c) || c.amount || $t(c.kind === 'note' ? 'playerBoard.emptyNote' : 'playerBoard.noName') }}</span>
                </v-tooltip>
              </button>
            </template>
            <BoardTools v-model:editing="editing" :card="c" :board-id="boardId" @remove="remove(c)" @picture="choosePicture(c)" />
          </v-menu>
          <button type="button" class="bare thumb thumb--add" :aria-label="$t('playerBoard.find.title')" @click="$emit('find')"><v-icon size="26">mdi-plus</v-icon></button>
        </div>
      </div>
    </div>

    <!-- What's being dragged from the dock or the search -->
    <Teleport to="body">
      <div v-if="ghost" class="ghost" :style="{ left: `${ghost.x}px`, top: `${ghost.y}px` }"><img v-if="ghost.image" :src="`/uploads/${ghost.image}`" alt="" /><span v-else>{{ ghost.name }}</span></div>
    </Teleport>
    <BoardPicker v-model="picking" :title="pickTitle" :campaign-id="store.campaignId" @pick="picturePicked" />
    <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden @change="chosen" />
  </div>
</template>

<script setup lang="ts">
import { cardImage, cardName, cardTop, nameOfFile, NOTE_COLORS, stringPath, type PlayerCard } from '~~/types/player-board'
import type { PickedPicture } from './Picker.vue'
import { BOARD_RIM } from '~~/types/player-board-look'

const props = defineProps<{ boardId: number | null }>()
defineEmits<{ find: [] }>()
const store = usePlayerBoardStore()
const upload = useUploadPicture()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const tone = useThemeTone()

const cards = computed(() => (props.boardId ? store.on(props.boardId) : []))
const back = computed(() => store.boards.find(b => b.id === props.boardId) ?? { look: 'cork' as const, image: null })
const picked = ref<number | null>(null)
const editing = ref(false)
const current = computed(() => store.cards.find(c => c.id === picked.value) ?? null)
const placeOf = (c: PlayerCard) => ({ left: `${c.x}%`, top: `${cardTop(c, store.ratio)}%`, width: `${c.w}%`, zIndex: c.z, transform: `rotate(${c.turn}deg)` })
const ropes = computed(() => store.strings.flatMap((s) => {
  const [a, b] = [s.a, s.b].map((id) => {
    const c = cards.value.find(c => c.id === id)
    return c && { x: c.x, y: cardTop(c, store.ratio), w: c.w }
  })
  return a && b ? [{ id: s.id, color: s.color, d: stringPath(a, b, store.ratio) }] : []
}))
/** The string that was clicked, and where */
const rope = ref<{ id: number, at: [number, number] } | null>(null)
function pick(id: number | null) {
  if (id !== picked.value) editing.value = false
  picked.value = id
}
function edit(id: number) {
  if (stringing.value) return
  picked.value = id
  editing.value = true
}
watch(() => props.boardId, () => {
  pick(null)
  stringing.value = false
})
async function run(action: Promise<unknown>) {
  try {
    await action
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
    await store.load(store.campaignId, true)
  }
}

// --- dragging ---
const stage = ref<HTMLElement | null>(null)
const dock = ref<HTMLElement | null>(null)
const drag = ref<{ id: number | null } | null>(null)
const over = ref<'board' | 'deck' | null>(null)
const ghost = ref<{ x: number, y: number, image: string | null, name: string } | null>(null)
const within = (el: HTMLElement | null, e: PointerEvent) => {
  const r = el?.getBoundingClientRect()
  return !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
}
/** Follows the pointer from here until it's let go; a wobble of a few pixels is still a click */
function follow(start: PointerEvent, move: (e: PointerEvent) => void, end: (e: PointerEvent) => void, click?: () => void) {
  if (start.button) return
  let moved = false
  const stop = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    over.value = drag.value = ghost.value = null
  }
  const onMove = (e: PointerEvent) => {
    if (!moved && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 5) return
    moved = true
    move(e)
  }
  const onUp = (e: PointerEvent) => {
    if (moved) end(e)
    stop()
    if (!moved) click?.()
  }
  const onCancel = () => {
    stop()
    if (moved) store.load(store.campaignId, true)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
}
const top = () => Math.max(0, ...cards.value.map(c => c.z)) + 1

function grabCard(e: PointerEvent, c: PlayerCard) {
  if (stringing.value) return tie(c)
  if (c.pinned) return pick(c.id)
  e.preventDefault()
  ;(e.currentTarget as HTMLElement).focus({ preventScroll: true })
  const r = stage.value!.getBoundingClientRect()
  const [x, y] = [c.x, cardTop(c, store.ratio)]
  const z = c.z === top() - 1 ? c.z : top()
  follow(e, (m) => {
    drag.value = { id: c.id }
    c.z = z
    c.x = Math.min(98, Math.max(-10, x + (m.clientX - e.clientX) / r.width * 100))
    c.y = Math.min(96, Math.max(0, y + (m.clientY - e.clientY) / r.height * 100))
    over.value = within(dock.value, m) ? 'deck' : null
    ghost.value = over.value ? ghostOf(m, c) : null
  }, (m) => {
    if (within(dock.value, m)) {
      Object.assign(c, { x, y })
      pick(null)
      run(store.toDeck(c.id))
    }
    else {
      pick(c.id)
      run(store.changeCard(c.id, { x: c.x, y: c.y, z }))
    }
  }, () => pick(c.id))
}
function grabGrip(e: PointerEvent, c: PlayerCard, what: 'w' | 'turn') {
  e.preventDefault()
  const r = stage.value!.getBoundingClientRect()
  const [was, x] = [c[what], c.x]
  follow(e, (m) => {
    drag.value = { id: c.id }
    if (what === 'turn') c.turn = Math.min(45, Math.max(-45, was - (m.clientX - e.clientX) / 4 - (m.clientY - e.clientY) / 4))
    else c.w = Math.min(70, Math.max(5, was + (m.clientX - e.clientX) / r.width * 100))
    if (Math.abs(c.turn) < 1.2) c.turn = 0
  }, () => run(store.changeCard(c.id, { [what]: c[what], x })))
}
const ghostOf = (e: PointerEvent, c: Partial<PlayerCard>, name = cardName(c as PlayerCard), image = cardImage(c as PlayerCard) ?? null) => ({ x: e.clientX, y: e.clientY, image, name: name || c.amount || '' })
/** From On deck or the search: lands where it's let go */
function carry(e: PointerEvent, look: Omit<NonNullable<typeof ghost.value>, 'x' | 'y'>, id: number | null, land: (where: Partial<PlayerCard>) => Promise<unknown>, click?: () => void) {
  if (e.button) return
  e.preventDefault()
  follow(e, (m) => {
    drag.value = { id }
    ghost.value = { ...look, x: m.clientX, y: m.clientY }
    over.value = within(stage.value, m) && props.boardId ? 'board' : within(dock.value, m) ? 'deck' : null
  }, (m) => {
    if (within(dock.value, m)) {
      if (id === null) run(land({ board_id: null }))
      return
    }
    if (!within(stage.value, m) || !props.boardId) return
    const r = stage.value!.getBoundingClientRect()
    run(land({ board_id: props.boardId, x: Math.min(90, Math.max(0, (m.clientX - r.left) / r.width * 100 - 8)), y: Math.min(90, Math.max(2, (m.clientY - r.top) / r.height * 100 - 8)), z: top() }))
  }, click)
}
function grabThumb(e: PointerEvent, c: PlayerCard) {
  carry(e, { image: cardImage(c), name: cardName(c) || c.amount || '' }, c.id, where => store.changeCard(c.id, where), () => pick(picked.value === c.id ? null : c.id))
}
defineExpose({
  carry: (e: PointerEvent, card: Partial<PlayerCard>, name: string, image: string | null) => carry(e, { image, name }, null, where => store.addCard({ ...card, ...where })),
})

onMounted(() => window.addEventListener('keydown', keys))
onBeforeUnmount(() => window.removeEventListener('keydown', keys))
function keys(e: KeyboardEvent) {
  if ((e.target as HTMLElement).closest?.('input, textarea, [contenteditable], .v-overlay')) return
  if (e.key === 'Escape') {
    stringing.value = false
    pick(null)
  }
  else if (e.key === 'Delete' && current.value) remove(current.value)
}

// --- taking off, with a way back ---
const undo = ref<(() => Promise<void>) | null>(null)
let undoTimer: ReturnType<typeof setTimeout> | undefined
async function remove(c: PlayerCard) {
  pick(null)
  await run(store.removeCard(c.id).then((back) => {
    undo.value = back
    clearTimeout(undoTimer)
    undoTimer = setTimeout(() => (undo.value = null), 10000)
  }))
}
function bringBack() {
  const back = undo.value
  undo.value = null
  if (back) run(back())
}
onBeforeUnmount(() => clearTimeout(undoTimer))

// --- strings ---
const stringing = ref(false)
const from = ref<number | null>(null)
watch(stringing, () => (from.value = null))
function tie(c: PlayerCard) {
  if (from.value === null) from.value = c.id
  else {
    if (from.value !== c.id) run(store.tie(from.value, c.id))
    // The next one goes on from here: a trail of clues is one click each
    from.value = from.value === c.id ? null : c.id
  }
}

// --- new cards ---
async function make(card: Partial<PlayerCard>, open = true) {
  await run(store.addCard({ board_id: props.boardId, ...card }).then((c) => {
    picked.value = c.id
    editing.value = open
  }))
}
/** Whose picture goes on it: for a new poster, or for a card that's there already */
const picking = ref(false)
const pickFor = ref<PlayerCard | 'wanted' | 'missing'>('wanted')
const pickTitle = computed(() => t(`playerBoard.picker.${typeof pickFor.value === 'string' ? pickFor.value : 'other'}`))
function choosePicture(what: typeof pickFor.value) {
  pickFor.value = what
  picking.value = true
}
function picturePicked(p: PickedPicture) {
  const what = pickFor.value
  if (typeof what === 'string') make({ kind: what, ...(p.entity_id ? { entity_id: p.entity_id } : { image: p.image }) })
  // A card about nobody yet is about them from now on
  else if (p.entity_id && !what.entity_id) run(store.changeCard(what.id, { entity_id: p.entity_id, image: null }))
  else if (p.image) run(store.changeCard(what.id, { image: p.entity_id === what.entity_id ? null : p.image }))
  else run(store.changeCard(what.id, { image: null, ...(what.entity_image ? { show_picture: false } : {}) }))
}
/** A cutout goes up as just the cutout; the switches bring pin and paper back */
const bareIfCutout = async (file: File) => (await isCutout(file) ? { no_pin: true, no_paper: true } : {})
const fileInput = ref<HTMLInputElement | null>(null)
async function chosen(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  const image = file && await upload(file)
  if (image) make({ kind: 'photo', image, title: nameOfFile(file!.name), ...await bareIfCutout(file!) }, false)
}
async function dropFile(e: DragEvent) {
  const file = [...(e.dataTransfer?.files ?? [])].find(f => f.type.startsWith('image/'))
  const image = file && await upload(file)
  if (image) make({ kind: 'photo', image, ...await bareIfCutout(file!), ...(dock.value?.contains(e.target as Node) ? { board_id: null } : {}) }, false)
}
const kit = [
  { key: 'note', icon: 'mdi-note', color: '#f1d873', run: () => make({ kind: 'note', color: NOTE_COLORS[0] }) },
  { key: 'photo', icon: 'mdi-image', color: '#7fb9d6', run: () => fileInput.value?.click() },
  { key: 'money', icon: 'mdi-hand-coin', color: '#e5b23c', run: () => make({ kind: 'money', title: t('playerBoard.reward') }) },
  { key: 'wanted', icon: 'mdi-account-alert', color: '#c99a5b', run: () => choosePicture('wanted') },
  { key: 'missing', icon: 'mdi-account-search', color: '#8fb4c9', run: () => choosePicture('missing') },
  { key: 'string', icon: 'mdi-vector-line', color: '#d9564a', run: () => {
    pick(null)
    stringing.value = !stringing.value
  } },
]
</script>

<style scoped>
.peek {
  display: grid;
  gap: 6px;
  max-width: 240px;
  padding: 4px 0;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
}
.peek img {
  display: block;
  max-width: 240px;
  max-height: 200px;
  margin: 0 auto;
  border-radius: 8px;
}
.frame {
  /* Never taller than the window: the tools stay in reach */
  width: min(100%, max(340px, 100vh - 380px) * var(--ratio) + 20px);
  padding: 10px;
  margin: 0 auto;
  background: var(--rim);
  border-radius: 16px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
}
.stage {
  position: relative;
  container-type: size;
  aspect-ratio: var(--ratio);
  touch-action: none;
}
.stage--over::after {
  position: absolute;
  inset: 0;
  content: '';
  border: 3px dashed rgba(255, 255, 255, 0.75);
  border-radius: 8px;
  pointer-events: none;
}
.sheet {
  position: absolute;
  inset: 0;
  overflow: clip;
  pointer-events: none;
  isolation: isolate;
}
.slot {
  position: absolute;
  cursor: grab;
  pointer-events: auto;
  user-select: none;
  outline: none;
  transform-origin: 50% 0;
  transition: left 0.2s, top 0.2s;
}
.slot > .pb-card {
  position: relative;
}
.slot--fast {
  cursor: grabbing;
  transition: none;
}
.slot--still {
  cursor: default;
}
.slot--on,
.slot--from,
.slot:focus-visible {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 5px;
}
.stage--string .slot {
  cursor: crosshair;
}
.grip {
  position: absolute;
  display: grid;
  width: 26px;
  height: 26px;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  border-radius: 50%;
  place-items: center;
  touch-action: none;
}
.grip--size {
  right: -18px;
  bottom: -18px;
  cursor: nwse-resize;
}
.grip--turn {
  bottom: -18px;
  left: -18px;
  cursor: ew-resize;
}
.pb-strings {
  z-index: 1000000;
}
.pb-strings .rope__grab {
  cursor: pointer;
  pointer-events: stroke;
  stroke: transparent;
  stroke-width: 1.3;
}
.pb-strings .rope--on,
.pb-strings path:has(+ .rope__grab:hover) {
  stroke-width: 0.8;
}
.pin {
  position: absolute;
  top: -6cqw;
  left: 44%;
  z-index: 4;
  width: 12cqw;
  height: 12cqw;
  cursor: pointer;
  border-radius: 50%;
}
.pin:hover {
  box-shadow: 0 0 0 2px #fff;
}
.empty {
  position: absolute;
  inset: 0;
  display: grid;
  gap: 8px;
  place-content: center;
  justify-items: center;
  padding: 20px;
  font-size: 18px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.85);
}
.bar {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 52px;
  margin-top: 10px;
}
/* The form lies over what's below instead of pushing it down */
.bar :deep(.tools__form) {
  position: absolute;
  top: calc(100% - 4px);
  right: -1px;
  left: -1px;
  padding: 10px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.14);
  border-top: 0;
  border-radius: 0 0 12px 12px;
  box-shadow: 0 12px 20px rgba(0, 0, 0, 0.45);
}
.bar__hint {
  font-size: 14px;
  opacity: 0.65;
}
.hint {
  position: absolute;
  top: 12px;
  left: 50%;
  z-index: 6;
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 14px;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  white-space: nowrap;
  background: rgb(var(--v-theme-surface));
  border-radius: 20px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
  transform: translateX(-50%);
}
.hint--undo {
  top: auto;
  bottom: 12px;
}
.under {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 10px;
}
.kit {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tool {
  display: grid;
  gap: 6px;
  place-content: center;
  justify-items: center;
  width: 78px;
  min-height: 92px;
  font-size: 14px;
  font-weight: 600;
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 14px;
}
.tool .v-icon {
  color: var(--c);
}
.tool:hover,
.tool--on {
  background: color-mix(in srgb, var(--c) 20%, transparent);
}
.tool--on {
  box-shadow: inset 0 0 0 2px var(--c);
}
.dock {
  flex: 1 1 380px;
  min-width: 0;
  padding: 10px 14px 12px;
  background: rgba(var(--v-theme-primary), 0.07);
  border-radius: 14px;
  box-shadow: inset 0 0 0 1px rgba(var(--v-theme-primary), 0.35);
}
.dock--over {
  background: rgba(var(--v-theme-primary), 0.2);
  box-shadow: inset 0 0 0 2px rgb(var(--v-theme-primary));
}
.dock__head {
  display: flex;
  gap: 8px;
  align-items: center;
  color: rgb(var(--v-theme-primary));
}
.dock__head small {
  font-size: 13px;
  color: rgba(var(--v-theme-on-surface), 0.7);
}
.dock__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.thumb {
  display: grid;
  width: 68px;
  height: 68px;
  padding: 5px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.2;
  color: #2b2118;
  text-align: center;
  overflow-wrap: anywhere;
  cursor: grab;
  background: var(--paper);
  border-radius: 9px;
  place-content: center;
  place-items: center;
  touch-action: none;
}
.thumb:has(img) {
  padding: 0;
}
.thumb:hover {
  box-shadow: 0 0 0 2px rgb(var(--v-theme-primary));
}
.thumb img {
  width: 68px;
  height: 68px;
  object-fit: cover;
  object-position: 50% 20%;
}
.thumb--note {
  width: 96px;
}
.thumb--gone {
  opacity: 0.3;
}
.thumb--add {
  color: rgba(var(--v-theme-on-surface), 0.6);
  cursor: pointer;
  background: none;
  outline: 2px dashed rgba(var(--v-theme-on-surface), 0.25);
  outline-offset: -2px;
}
.ghost {
  position: fixed;
  z-index: 3000;
  display: grid;
  width: 92px;
  min-height: 60px;
  padding: 5px;
  font-size: 13px;
  font-weight: 700;
  color: #2b2118;
  text-align: center;
  pointer-events: none;
  background: #f3ead6;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
  transform: translate(-50%, -40%) rotate(-3deg);
  place-items: center;
}
.ghost img {
  width: 82px;
  height: 82px;
  object-fit: cover;
  object-position: 50% 20%;
}
</style>
