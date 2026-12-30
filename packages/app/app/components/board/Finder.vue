<template>
  <!-- Anything in DM Hero, onto the board or On deck -->
  <div class="finder">
    <v-text-field ref="field" v-model="search" :placeholder="$t('playerBoard.find.placeholder')" prepend-inner-icon="mdi-magnify" variant="outlined" density="compact" hide-details clearable @keydown.enter="found[0] && put(found[0], boardId)" />
    <div class="kinds">
      <button v-for="k in KINDS" :key="k.key" type="button" class="bare kind" :class="{ 'kind--on': kind === k.key }" :style="{ '--c': tone(k.color) }" :aria-pressed="kind === k.key" :aria-label="$t(`playerBoard.find.kinds.${k.key}`)" @click="kind = kind === k.key ? null : k.key"><v-icon size="20">{{ k.icon }}</v-icon><v-tooltip activator="parent" location="top">{{ $t(`playerBoard.find.kinds.${k.key}`) }}</v-tooltip></button>
    </div>
    <div class="list">
      <div v-for="f in found" :key="f.key" class="row" @pointerdown="$emit('grab', $event, f)">
        <span class="row__pic" :style="{ '--c': tone(lookOf(f).color) }"><img v-if="f.image" :src="`/uploads/${f.image}`" alt="" loading="lazy" draggable="false" /><v-icon v-else size="24">{{ lookOf(f).icon }}</v-icon></span>
        <span class="row__name"><b>{{ f.name || $t('playerBoard.find.kinds.picture') }}</b><small>{{ ['money', 'picture', 'page'].includes(f.kind) ? f.sub || $t(`playerBoard.find.kinds.${f.kind}`) : $t(`entityTabs.types.${toPreviewType(f.sub) ?? 'npc'}`) }}</small></span>
        <v-btn v-for="b in BUTTONS" :key="b.key" size="small" variant="tonal" :icon="b.icon" :disabled="b.key === 'board' && !boardId" :color="done === `${b.key}-${f.key}` ? 'success' : undefined" :aria-label="$t(`playerBoard.find.${b.key}`)" @pointerdown.stop @click="put(f, b.key === 'board' ? boardId : null)"><v-icon size="20">{{ done === `${b.key}-${f.key}` ? 'mdi-check' : b.icon }}</v-icon><v-tooltip activator="parent" location="top">{{ $t(`playerBoard.find.${b.key}`) }}</v-tooltip></v-btn>
      </div>
      <p v-if="!found.length && !loading" class="none">{{ $t(kind === 'money' && !search ? 'playerBoard.find.typeMoney' : 'playerBoard.find.none') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { toPreviewType } from '~/stores/entityTabs'
import type { PlayerCard } from '~~/types/player-board'

type Kind = 'person' | 'place' | 'item' | 'money' | 'picture' | 'page' | 'other'
interface Found { key: string, kind: Kind, name: string, sub: string, image: string | null, card: Partial<PlayerCard> }
defineProps<{ boardId: number | null }>()
defineEmits<{ grab: [e: PointerEvent, found: Found] }>()
const store = usePlayerBoardStore()
const snackbar = useSnackbarStore()
const { t } = useI18n()
const tone = useThemeTone()

const KINDS: { key: Kind, icon: string, color: string }[] = [
  { key: 'person', icon: 'mdi-account', color: ENTITY_COLORS.npc },
  { key: 'place', icon: 'mdi-map-marker', color: ENTITY_COLORS.location },
  { key: 'item', icon: 'mdi-sword', color: ENTITY_COLORS.item },
  { key: 'money', icon: 'mdi-hand-coin', color: '#e5b23c' },
  { key: 'picture', icon: 'mdi-image', color: '#7fb9d6' },
  { key: 'page', icon: 'mdi-script-text-outline', color: '#b98a4a' },
  { key: 'other', icon: 'mdi-dots-horizontal', color: ENTITY_COLORS.lore },
]
const lookOf = (f: Found) => KINDS.find(k => k.key === f.kind)!
const BUTTONS = [{ key: 'deck', icon: 'mdi-tray-arrow-down' }, { key: 'board', icon: 'mdi-pin' }] as const

const search = ref<string | null>('')
const kind = ref<Kind | null>(null)
const found = ref<Found[]>([])
const loading = ref(false)
let asked = 0
async function look() {
  const mine = ++asked
  loading.value = true
  const list = await $fetch<Found[]>('/api/player-board/find' as string, { query: { campaignId: store.campaignId, q: search.value || undefined, kind: kind.value || undefined } }).catch(() => [])
  if (mine !== asked) return
  found.value = list
  loading.value = false
}
let wait: ReturnType<typeof setTimeout> | undefined
watch([search, kind, () => store.campaignId], ([, k], [, before]) => {
  clearTimeout(wait)
  wait = setTimeout(look, k === before ? 150 : 0)
})
onMounted(() => store.campaignId && look())
onBeforeUnmount(() => clearTimeout(wait))

const done = ref('')
async function put(f: Found, board: number | null) {
  try {
    await store.addCard({ ...f.card, board_id: board })
    done.value = `${board ? 'board' : 'deck'}-${f.key}`
    setTimeout(() => (done.value = ''), 1200)
  }
  catch {
    snackbar.error(t('playerBoard.saveError'))
  }
}
const field = ref<{ focus: () => void } | null>(null)
defineExpose({ focus: () => field.value?.focus() })
</script>

<style scoped>
.kinds {
  display: flex;
  gap: 6px;
  margin: 10px 0 8px;
}
.kind {
  display: grid;
  flex: 1;
  height: 36px;
  color: var(--c);
  background: rgba(var(--v-theme-on-surface), 0.05);
  border-radius: 9px;
  place-items: center;
}
.kind:hover {
  background: color-mix(in srgb, var(--c) 16%, transparent);
}
.kind--on,
.kind--on:hover {
  background: color-mix(in srgb, var(--c) 30%, transparent);
  box-shadow: inset 0 0 0 2px var(--c);
}
.list {
  max-height: 420px;
  margin-right: -6px;
  overflow-y: auto;
}
.row {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 6px;
  cursor: grab;
  user-select: none;
  border-radius: 10px;
}
.row:hover {
  background: rgba(var(--v-theme-on-surface), 0.06);
}
.row__pic {
  display: grid;
  flex: none;
  width: 46px;
  height: 46px;
  overflow: hidden;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 16%, transparent);
  border-radius: 9px;
  place-items: center;
}
.row__pic img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 20%;
}
.row__name {
  display: grid;
  flex: 1;
  min-width: 0;
  line-height: 1.25;
}
.row__name b {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.row__name small {
  font-size: 13px;
  opacity: 0.7;
}
.none {
  padding: 14px 6px;
  opacity: 0.75;
}
</style>
