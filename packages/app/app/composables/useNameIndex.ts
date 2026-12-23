import { buildNameIndex, type NameIndex } from '~/utils/gameTerms'

let shared: ComputedRef<NameIndex> | null = null

/** Every entry's name, worked out once for the whole app */
export function useNameIndex(): ComputedRef<NameIndex> {
  if (import.meta.server) return computed(() => ({ match: null, find: new Map() }))
  shared ??= effectScope(true).run(() => {
    const story = useStoryBoardStore()
    return computed(() => buildNameIndex(story.entities))
  })!
  return shared
}

/** The entry a page is about: its own name isn't a link there */
export const OWN_ENTRY: InjectionKey<Ref<number | null>> = Symbol('own-entry')
