import { defineStore } from 'pinia'
import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'
import type { RuleRef } from '~~/types/abilities'

let timer: ReturnType<typeof setTimeout> | undefined

/** The card that shows up when the pointer rests on a name. One for the whole app. */
export const useHoverCardStore = defineStore('hoverCard', {
  state: () => ({ open: false, type: null as EntityPreviewType | null, id: null as number | null, rule: null as RuleRef | null, el: null as HTMLElement | null, /** The entry under the pointer right now, card or not */ at: null as { type: EntityPreviewType, id: number, el: HTMLElement } | null }),
  actions: {
    over(type: EntityPreviewType, id: number, el: HTMLElement) {
      this.at = { type, id, el: markRaw(el) }
      this.show({ type, id, rule: null }, el)
    },
    overRule(rule: RuleRef, el: HTMLElement) {
      this.show({ type: null, id: null, rule }, el)
    },
    show(what: { type: EntityPreviewType | null, id: number | null, rule: RuleRef | null }, el: HTMLElement) {
      clearTimeout(timer)
      timer = setTimeout(() => {
        Object.assign(this, what)
        this.el = markRaw(el)
        this.open = true
      }, 280)
    },
    out() {
      clearTimeout(timer)
      timer = setTimeout(() => {
        this.open = false
      }, 120)
    },
  },
})
