import { describe, expect, it } from 'vitest'
import { buildNameIndex } from '../../app/utils/gameTerms'
import { headingCase, samePlace, sceneTitle } from '../../app/utils/sceneHeadings'

describe('scene headings', () => {
  it('finds a place whatever the heading looks like', () => {
    expect(samePlace('The Gilded Eel', 'GILDED EEL (tavern)')).toBe(true)
    expect(samePlace("Miller's Rest", 'MILLER’S REST')).toBe(true)
    expect(samePlace('The Gilded Eel', 'Gilded')).toBe(false)
    expect(samePlace('', '')).toBe(false)
  })

  it('calms shouted headings and keeps names', () => {
    expect(headingCase('IF ADA TALKS', ['Ada', 'Bo'])).toBe('If Ada talks')
    expect(headingCase('ADA AND THE MILL', ['Ada'])).toBe('Ada and the mill')
    expect(headingCase('What Ada wants')).toBe('What Ada wants')
  })

  it('leaves the filing marks out of a title', () => {
    expect(sceneTitle('S9 · LF: The Gilded Eel (tavern)')).toEqual({ title: 'The Gilded Eel', note: 'Tavern' })
    expect(sceneTitle('S9 · (if they go) The mill')).toEqual({ title: 'The mill', note: 'If they go' })
    expect(sceneTitle('S9 · 5. Market day')).toEqual({ title: 'Market day', note: '' })
    expect(sceneTitle('A raven at the window')).toEqual({ title: 'A raven at the window', note: '' })
    expect(sceneTitle('(later)')).toEqual({ title: '(later)', note: '' })
  })

  it('knows the first names of who is in the scene', () => {
    const all = [{ id: 1, name: 'Ada Farrow', type: 'NPC' }, { id: 2, name: 'Bo Farrow', type: 'NPC' }, { id: 3, name: 'Captain Brine', type: 'NPC' }]
    expect(buildNameIndex(all).find.has('Ada')).toBe(false)
    const names = buildNameIndex(all, [all[0]!, all[2]!])
    expect(names.find.get('Ada')?.id).toBe(1)
    expect(names.find.get('Brine')?.id).toBe(3)
    expect(names.find.has('Bo')).toBe(false)
  })
})
