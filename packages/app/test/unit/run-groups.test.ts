import { describe, expect, it } from 'vitest'
import { runConditionOf, orderAfterDrop, runGroupOf } from '../../app/utils/runGroups'

const scene = (title: string, location_name: string | null = null, more = {}) => ({ title, location_name, ...more })

describe('run sheet groups', () => {
  it('reads the part from the title', () => {
    expect(runGroupOf(scene('The raven at the window'))).toBe('main')
    expect(runGroupOf(scene('S9 · (if they go) The mill', 'The Mill'))).toBe('maybe')
    expect(runGroupOf(scene('The well (if found)'))).toBe('maybe')
    expect(runGroupOf(scene('S9 · LF: The Gilded Eel (tavern)', 'Gilded Eel'))).toBe('place')
    expect(runGroupOf(scene('The Gilded Eel burns down', 'Gilded Eel'))).toBe('main')
  })

  it('goes by what was chosen by hand first', () => {
    expect(runGroupOf(scene('(if they go) The mill', 'The Mill', { run_group: 'main' }))).toBe('main')
    expect(runGroupOf(scene('The Gilded Eel', 'Gilded Eel', { run_group: 'maybe' }))).toBe('maybe')
  })

  it('knows the condition', () => {
    expect(runConditionOf(scene('(if they go) The mill'))).toBe('If they go')
    expect(runConditionOf(scene('(if they go) The mill', null, { run_if: 'If Ada asks' }))).toBe('If Ada asks')
    expect(runConditionOf(scene('The Gilded Eel (tavern)'))).toBe('')
  })

  it('drops a scene without disturbing the others', () => {
    expect(orderAfterDrop([1, 2, 3, 4, 5], [1, 5, 3], 5)).toEqual([1, 2, 5, 3, 4])
    expect(orderAfterDrop([1, 2, 3, 4, 5], [2, 4, 1], 1)).toEqual([2, 3, 4, 1, 5])
    expect(orderAfterDrop([1, 2, 3], [2], 2)).toEqual([1, 3, 2])
  })
})
