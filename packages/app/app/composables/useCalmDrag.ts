/** How close to the edge the pointer has to be, and for how long, before the page moves */
const EDGE = 44
const WAIT = 350
/** Pixels per second, at the start of the edge and right at it */
const SLOW = 60
const FAST = 420
/** Room below the last card to drop something into */
const SPARE = 240

/**
 * Moving or resizing a card near the edge of the page. The browser's own scrolling
 * is far too eager there, and a board that shrinks under the pointer makes the page
 * jump. So: the browser's is off, the board keeps its height until you let go, and
 * the page moves slowly, only while you rest at the edge.
 */
export function useCalmDrag(board: Ref<HTMLElement | null>, active: Ref<boolean>) {
  let frame = 0
  let scroller: HTMLElement | null = null
  let move: PointerEvent | null = null
  let since = 0
  let before = 0
  let limit = 0
  let rest = 0
  let nudge = 0.01

  const onHandle = (e: Event) => active.value && (e.target as HTMLElement | null)?.closest?.('.drag-handle, .vgl-item__resizer') && !(e.target as HTMLElement).closest('button')

  function scrollParent(el: HTMLElement | null) {
    while (el && !['auto', 'scroll'].includes(getComputedStyle(el).overflowY)) el = el.parentElement
    return el
  }
  /** The browser scrolls by itself only if the press could have started a text selection */
  function press(e: MouseEvent) {
    if (onHandle(e)) e.preventDefault()
  }
  function start(e: PointerEvent) {
    if (e.button !== 0 || !onHandle(e)) return
    stop()
    scroller = scrollParent(board.value)
    if (!scroller) return
    limit = scroller.scrollHeight + SPARE
    move = null
    since = 0
    before = performance.now()
    window.addEventListener('pointermove', track, true)
    window.addEventListener('pointerup', stop, true)
    window.addEventListener('pointercancel', stop, true)
    scroller.addEventListener('scroll', follow)
    frame = requestAnimationFrame(step)
  }
  function track(e: PointerEvent) {
    if (e.isTrusted) move = e
  }
  /** The page moved, the pointer didn't: tell the grid, so the card stays under it */
  function follow() {
    if (!move) return
    nudge = -nudge
    const { clientX, clientY, pointerId, pointerType, isPrimary, buttons } = move
    ;(move.target ?? document).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: clientX + nudge, clientY, pointerId, pointerType, isPrimary, buttons }))
  }
  function step(now: number) {
    frame = requestAnimationFrame(step)
    const el = scroller
    const b = board.value
    if (!el || !b) return
    const dt = Math.min(50, now - before) / 1000
    before = now
    if (b.offsetHeight > (parseFloat(b.style.minHeight) || 0)) b.style.minHeight = `${b.offsetHeight}px`
    if (!move) return
    const r = el.getBoundingClientRect()
    const down = move.clientY - (r.bottom - EDGE)
    const up = r.top + EDGE - move.clientY
    const depth = Math.min(1, Math.max(down, up) / EDGE)
    if (depth <= 0) {
      since = 0
      return
    }
    since ||= now
    if (now - since < WAIT) return
    // Whole pixels only; the rest waits for the next frame
    rest += (SLOW + (FAST - SLOW) * depth * depth) * dt
    const px = Math.floor(rest)
    rest -= px
    const max = Math.min(el.scrollHeight, limit) - el.clientHeight
    el.scrollTop = down > 0 ? Math.max(el.scrollTop, Math.min(max, el.scrollTop + px)) : el.scrollTop - px
  }
  function stop() {
    cancelAnimationFrame(frame)
    window.removeEventListener('pointermove', track, true)
    window.removeEventListener('pointerup', stop, true)
    window.removeEventListener('pointercancel', stop, true)
    scroller?.removeEventListener('scroll', follow)
    scroller = null
    if (board.value) board.value.style.minHeight = ''
  }

  watch(board, (el, old) => {
    old?.removeEventListener('mousedown', press, true)
    old?.removeEventListener('pointerdown', start, true)
    el?.addEventListener('mousedown', press, true)
    el?.addEventListener('pointerdown', start, true)
  }, { flush: 'post', immediate: true })
  onBeforeUnmount(stop)
}
