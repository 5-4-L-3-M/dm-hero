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
