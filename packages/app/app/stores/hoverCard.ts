import { defineStore } from 'pinia'
import type { EntityPreviewType } from '~/components/shared/EntityPreviewDialog.vue'

let timer: ReturnType<typeof setTimeout> | undefined

/** The card that shows up when the pointer rests on a name. One for the whole app. */
export const useHoverCardStore = defineStore('hoverCard', {
  state: () => ({ open: false, type: null as EntityPreviewType | null, id: null as number | null, el: null as HTMLElement | null }),
  actions: {
    over(type: EntityPreviewType, id: number, el: HTMLElement) {
      clearTimeout(timer)
      timer = setTimeout(() => {
        this.$patch({ type, id })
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
