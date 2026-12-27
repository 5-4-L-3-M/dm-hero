<template>
  <section class="dash-card" :class="{ 'dash-card--arrange': arranging, 'dash-card--locked': arranging && locked, 'dash-card--full': full, 'dash-card--paper': paper }" :style="{ '--card': tone(color ?? '#8a8f98') }">
    <header v-if="full ? card.searchable : !bare || arranging" class="dash-card__head" :class="{ 'drag-handle': arranging && !locked }">
      <v-icon v-if="arranging && !locked" size="16" class="text-medium-emphasis">mdi-drag</v-icon>
      <template v-if="!full">
        <v-icon size="18" class="dash-card__icon">{{ icon }}</v-icon>
        <h3 class="dash-card__title">{{ title }}</h3>
      </template>
      <input
        v-if="searching || full"
        ref="searchEl"
        v-model="card.q"
        class="bare dash-card__search"
        type="search"
        :placeholder="$t('common.search')"
        :aria-label="$t('common.search')"
        @keydown.esc.stop="closeSearch"
      />
      <span v-else class="flex-grow-1" />
      <button v-if="expandable && !full && !arranging" type="button" class="bare dash-card__btn dash-card__all" :class="{ 'dash-card__all--quiet': !card.hidden && !clipped }" @click="card.showAll()">
        {{ $t('dashboardBoards.showAll') }}<span v-if="card.hidden" class="dash-card__more">+{{ card.hidden }}</span>
      </button>
      <button v-if="card.searchable && !arranging && !full" type="button" class="bare dash-card__btn" :aria-label="$t('common.search')" @click="searching ? closeSearch() : openSearch()">
        <v-icon size="17">{{ searching ? 'mdi-close' : 'mdi-magnify' }}</v-icon>
      </button>
      <button v-if="arranging" type="button" class="bare dash-card__btn" :class="{ 'dash-card__btn--on': locked }" :aria-label="locked ? $t('dashboardBoards.unlock') : $t('dashboardBoards.lock')" :aria-pressed="!!locked" @click.stop="$emit('lock')">
        <v-icon size="17">{{ locked ? 'mdi-lock' : 'mdi-lock-open-variant-outline' }}</v-icon>
        <v-tooltip activator="parent" location="top">{{ locked ? $t('dashboardBoards.unlock') : $t('dashboardBoards.lock') }}</v-tooltip>
      </button>
      <button v-if="arranging && !locked" type="button" class="bare dash-card__btn" :aria-label="$t('dashboardBoards.remove')" @click.stop="$emit('remove')">
        <v-icon size="17">mdi-close</v-icon>
      </button>
    </header>
    <div ref="body" class="dash-card__body" :class="{ 'dash-card__body--pad': !flush && !bare, 'dash-card__body--clip': expandable && !full, 'dash-card__body--fade': clipped }">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import { BOARD_CARD, type BoardCard } from '~/composables/useBoardCard'

/**
 * The shell every dashboard card sits in. Icon and title are always in the same
 * corner. A card shows what fits; "Show all" opens the rest in the side panel.
 */
const props = defineProps<{
  title: string
  icon: string
  color?: string
  arranging?: boolean
  /** stays put while arranging */
  locked?: boolean
  /** no padding: the content goes to the edge */
  flush?: boolean
  /** no title bar */
  bare?: boolean
  /** there's a longer version for the side panel */
  expandable?: boolean
  /** this is that longer version */
  full?: boolean
  focus?: string | number | null
  /** looks like a pinned sheet of paper */
  paper?: boolean
}>()
const emit = defineEmits<{ remove: [], lock: [], showAll: [focus: string | number | null] }>()
const tone = useThemeTone()

const card = reactive<BoardCard>({ full: !!props.full, focus: props.focus ?? null, hidden: 0, searchable: false, q: '', search: () => void openSearch(), showAll: (focus = null) => emit('showAll', focus) })
provide(BOARD_CARD, card)

const searching = ref(false)
const searchEl = ref<HTMLInputElement | null>(null)
async function openSearch() {
  searching.value = true
  await nextTick()
  searchEl.value?.focus()
}
function closeSearch() {
  searching.value = false
  card.q = ''
}

// Text that's too long fades out at the bottom instead of growing a scroll bar
const body = ref<HTMLElement | null>(null)
const clipped = ref(false)
function measure() {
  const el = body.value
  clipped.value = !!el && !!props.expandable && !props.full && !card.hidden && el.scrollHeight > el.clientHeight + 4
}
let sizes: ResizeObserver | null = null
let changes: MutationObserver | null = null
onMounted(() => {
  sizes = new ResizeObserver(measure)
  changes = new MutationObserver(measure)
  sizes.observe(body.value!)
  changes.observe(body.value!, { childList: true, subtree: true, characterData: true })
})
onBeforeUnmount(() => {
  sizes?.disconnect()
  changes?.disconnect()
})
</script>

<style scoped>
.dash-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
  background: rgb(var(--v-theme-surface));
}
.dash-card--full {
  height: auto;
  padding-top: 8px;
  overflow: visible;
  border: 0;
  border-radius: 0;
}
.dash-card--arrange {
  outline: 2px dashed rgba(var(--v-theme-primary), 0.5);
  outline-offset: -2px;
}
.dash-card--locked {
  outline: 2px solid rgba(var(--v-theme-on-surface), 0.25);
}
.dash-card .dash-card__btn--on {
  color: rgb(var(--v-theme-primary));
}
.dash-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  flex-shrink: 0;
  padding: 0 8px 0 12px;
}
.dash-card__icon {
  color: var(--card);
}
.dash-card__title {
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dash-card__btn {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 6px;
  border-radius: 8px;
  flex-shrink: 0;
  font-size: 0.75rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
.dash-card__btn:hover,
.dash-card__btn:focus-visible {
  color: var(--card);
  background: color-mix(in srgb, var(--card) 14%, transparent);
}
/* Nothing is hidden: only offered while you're on the card */
.dash-card__all--quiet {
  opacity: 0;
}
.dash-card:hover .dash-card__all--quiet,
.dash-card__all--quiet:focus-visible {
  opacity: 1;
}
.dash-card__more {
  margin-left: 5px;
  color: var(--card);
}
.dash-card__search {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 10px;
  border-radius: 13px;
  font-size: 0.8125rem;
  background: rgba(var(--v-theme-on-surface), 0.07);
  outline: none;
}
.dash-card__search:focus {
  box-shadow: 0 0 0 1px var(--card);
}
.drag-handle {
  cursor: move;
  user-select: none;
}
.dash-card__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  position: relative;
}
.dash-card__body--pad {
  padding: 2px 12px 10px;
}
.dash-card__body--clip {
  overflow: clip;
}
.dash-card__body--fade {
  mask-image: linear-gradient(to bottom, #000 calc(100% - 36px), transparent);
}
/* A sheet of paper with a pin through it */
.dash-card--paper {
  background: color-mix(in oklab, rgb(var(--v-theme-surface)) 80%, #e3b54a);
  border-color: color-mix(in oklab, rgb(var(--v-theme-surface)) 60%, #e3b54a);
  border-radius: 3px 3px 14px 3px;
}
</style>
