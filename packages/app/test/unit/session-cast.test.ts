import { describe, expect, it } from 'vitest'
import { sessionPeople, setSessionPerson } from '../../app/utils/sessionCast'

const none = { add: [], off: [] }
const scene = (id: number, npcs: number[]) => ({ id, entities: [...npcs.map(n => ({ id: n, name: `N${n}`, type: 'NPC' as const })), { id: 900, name: 'Mill', type: 'Location' as const }] })

describe('people of the coming session', () => {
  it('takes only NPCs from the scenes, each once', () => {
    expect(sessionPeople([scene(1, [10, 11]), scene(2, [11, 12])], none)).toEqual([10, 11, 12])
  })

  it('someone taken off stays off until they are in a new scene', () => {
    const scenes = [scene(1, [10, 11])]
    const cast = setSessionPerson(none, scenes, 10, false)
    expect(sessionPeople(scenes, cast)).toEqual([11])
    expect(sessionPeople([...scenes, scene(2, [10])], cast)).toContain(10)
    expect(sessionPeople(scenes, setSessionPerson(cast, scenes, 10, true))).toEqual([10, 11])
  })

  it('someone added stays while one of the scenes from then is planned', () => {
    const scenes = [scene(1, [10]), scene(2, [])]
    const cast = setSessionPerson(none, scenes, 50, true)
    expect(sessionPeople(scenes, cast)).toEqual([10, 50])
    expect(sessionPeople([scene(2, []), scene(3, [])], cast)).toEqual([50])
    expect(sessionPeople([scene(4, [12])], cast)).toEqual([12])
    expect(sessionPeople(scenes, setSessionPerson(cast, scenes, 50, false))).toEqual([10])
  })
})
