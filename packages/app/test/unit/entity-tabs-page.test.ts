import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { PAGE_KEY, useEntityTabsStore } from '../../app/stores/entityTabs'

describe('side panel tabs', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('closes the panel with the page tab when nothing else is open', () => {
    const tabs = useEntityTabsStore()
    tabs.openPage({ title: '8 Frostmoon', icon: 'mdi-calendar' })
    expect([tabs.panelOpen, tabs.activeKey]).toEqual([true, PAGE_KEY])
    tabs.closePage()
    expect([tabs.panelOpen, tabs.activeKey, tabs.page]).toEqual([false, null, null])
  })

  it('goes back to the open entries when the page tab closes', () => {
    const tabs = useEntityTabsStore()
    tabs.open('npc', 1, 'Evander')
    tabs.openPage({ title: 'Reputation', icon: 'mdi-scale-balance' })
    tabs.closePage()
    expect([tabs.panelOpen, tabs.activeKey]).toEqual([true, 'npc:1'])
  })

  it('adds a tab in the background without leaving the current one', () => {
    const tabs = useEntityTabsStore()
    tabs.open('npc', 1, 'Evander')
    tabs.open('npc', 2, 'Bess', true)
    expect([tabs.count, tabs.activeKey]).toEqual([2, 'npc:1'])
  })
})

describe('tabs that stay and tabs that don\'t', () => {
  beforeEach(() => setActivePinia(createPinia()))
  const names = (tabs: ReturnType<typeof useEntityTabsStore>) => tabs.tabs.map(t => t.name)

  it('uses the same tab for plain clicks, with a way back', () => {
    const tabs = useEntityTabsStore()
    tabs.open('npc', 1, 'Evander')
    tabs.open('npc', 2, 'Bess')
    tabs.open('item', 3, 'Coin')
    expect(names(tabs)).toEqual(['Coin'])
    tabs.back()
    expect([names(tabs), tabs.activeKey]).toEqual([['Bess'], 'npc:2'])
    tabs.back()
    tabs.back()
    expect(names(tabs)).toEqual(['Evander'])
  })

  it('never takes the place of a tab that was asked for, pinned or being edited', () => {
    const tabs = useEntityTabsStore()
    tabs.open('npc', 1, 'Evander', true)
    tabs.open('npc', 2, 'Bess')
    tabs.hold('npc:2', { pinned: true })
    tabs.open('npc', 3, 'Cole')
    tabs.editing = true
    tabs.open('npc', 4, 'Dora')
    expect([names(tabs), tabs.activeKey]).toEqual([['Evander', 'Bess', 'Cole', 'Dora'], 'npc:3'])
  })

  it('keeps pinned and grouped tabs on close all', () => {
    const tabs = useEntityTabsStore()
    for (const [id, name] of [[1, 'Evander'], [2, 'Bess'], [3, 'Cole']] as const) tabs.open('npc', id, name, true)
    tabs.hold('npc:1', { pinned: true })
    const group = tabs.addGroup('Crew', 'npc:3')
    tabs.changeGroup(group, { folded: true })
    tabs.activate('npc:2')
    tabs.closeAll()
    expect([names(tabs), tabs.panelOpen]).toEqual([['Evander', 'Cole'], true])
    tabs.activate('npc:3')
    expect(tabs.groups[0]!.folded).toBe(false)
    tabs.removeGroup(group)
    expect(names(tabs)).toEqual(['Evander', 'Cole'])
  })

  it('moves a dragged tab into the group it is dropped on', () => {
    const tabs = useEntityTabsStore()
    tabs.open('npc', 1, 'Evander', true)
    tabs.open('npc', 2, 'Bess', true)
    const group = tabs.addGroup('Crew', 'npc:2')
    tabs.move('npc:1', { before: 'npc:2' })
    expect(tabs.inGroup(group).map(t => t.name)).toEqual(['Evander', 'Bess'])
    tabs.move('npc:2', { group: null })
    expect(tabs.freeTabs.map(t => t.name)).toEqual(['Bess'])
  })
})
