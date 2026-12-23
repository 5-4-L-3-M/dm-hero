/**
 * Shows an area's scroll bar while it scrolls or the pointer is over it, and
 * fades it out after (look: assets/css/scrollbars.css).
 */
const STAY = 900

export default defineNuxtPlugin(() => {
  const shown = new WeakSet<Element>()
  const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>()
  let hovered: Element | null = null

  function fade(el: Element, to: 0 | 1) {
    if (shown.has(el) === !!to) return
    if (to) shown.add(el)
    else shown.delete(el)
    el.animate([{ '--scrollbar': 1 - to }, { '--scrollbar': to }], { duration: to ? 150 : 500, fill: 'forwards' })
  }
  function show(el: Element) {
    clearTimeout(timers.get(el))
    fade(el, 1)
  }
  function hideSoon(el: Element) {
    clearTimeout(timers.get(el))
    timers.set(el, setTimeout(() => {
      if (el !== hovered) fade(el, 0)
    }, STAY))
  }
  const scrolls = (el: Element) => {
    if (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1) return false
    const s = getComputedStyle(el)
    return /auto|scroll/.test(s.overflowY + s.overflowX)
  }

  document.addEventListener('scroll', (e) => {
    const el = e.target === document ? document.documentElement : e.target as Element
    show(el)
    hideSoon(el)
  }, { capture: true, passive: true })

  document.addEventListener('pointerover', (e) => {
    let el = e.target as Element | null
    while (el && !scrolls(el)) el = el.parentElement
    if (el === hovered) return
    if (hovered) hideSoon(hovered)
    hovered = el
    if (el) show(el)
  }, { passive: true })
})
