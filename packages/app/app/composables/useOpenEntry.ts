import { toPreviewType } from '~/stores/entityTabs'

/**
 * Open an entry the same way everywhere: as a tab in the side panel. Inside a
 * dialog (which covers the panel) it's a quick preview on top instead. Pass
 * what was clicked, so it knows where it is.
 */
export function useOpenEntry() {
  const tabs = useEntityTabsStore()
  const peek = useEntityPeekStore()
  return (type: string | null | undefined, id: number | null | undefined, name = '', from?: Element | null, background = false) => {
    const kind = toPreviewType(type)
    if (!kind || !id) return
    // Docked dialogs sit beside the side panel, so that one is in reach
    if (from?.closest('.v-overlay__content') && !from.closest('.docked-dialog')) peek.show(kind, id)
    else tabs.open(kind, id, name, background)
  }
}
