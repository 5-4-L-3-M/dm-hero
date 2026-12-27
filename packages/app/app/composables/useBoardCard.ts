import type { InjectionKey, Ref } from 'vue'

/** What a dashboard card and its frame tell each other */
export interface BoardCard {
  /** Opened in the side panel: everything shows, nothing is cut */
  full: boolean
  /** What was clicked to get there (a scene, a table …) */
  focus: string | number | null
  /** How many things didn't fit on the card */
  hidden: number
  /** The card can be searched: the frame shows the magnifier */
  searchable: boolean
  q: string
  /** Opens the search field from inside the card */
  search: () => void
  showAll: (focus?: string | number | null) => void
}
export const BOARD_CARD: InjectionKey<BoardCard> = Symbol('boardCard')

export function useBoardCard(): BoardCard {
  return inject(BOARD_CARD, () => reactive<BoardCard>({ full: true, focus: null, hidden: 0, searchable: false, q: '', search: () => {}, showAll: () => {} }), true)
}

/**
 * How many equal tiles fit in a box, so cards never need a scroll bar.
 * col = the narrowest a tile may get; without it, one per row.
 */
export function useFit(el: Ref<HTMLElement | null>, row: number, col = 0) {
  const width = ref(0)
  const height = ref(0)
  let observer: ResizeObserver | null = null
  onMounted(() => {
    observer = new ResizeObserver(([entry]) => {
      width.value = entry!.contentRect.width
      height.value = entry!.contentRect.height
    })
    if (el.value) observer.observe(el.value)
  })
  onBeforeUnmount(() => observer?.disconnect())
  const cols = computed(() => (col ? Math.max(1, Math.floor(width.value / col)) : 1))
  const count = computed(() => cols.value * Math.max(1, Math.floor(height.value / row)))
  return { cols, count, width, height }
}
