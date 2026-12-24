import { describe, expect, it } from 'vitest'
import { obsAuth } from '../../app/utils/obsClient'
import { fightChanges, hasRules, nextWhen, sameStreamPage, sourceIcon, type FightRules } from '../../app/utils/streamRules'

const rules = (r: Partial<FightRules> = {}): FightRules => ({ fightScene: null, calmScene: null, sources: [], ...r })

describe('stream', () => {
  it('answers OBS the way its protocol documents it', async () => {
    expect(await obsAuth('supersecretpassword', 'lM1GncleQOaCu9lT1yeUZhFYnqhsLLP1G5lAGo3ixaI=', '+IxH4CnCiqpX1rM9scsNynZzbOe4KhDeYcTNS3PDaeY='))
      .toBe('1Ct943GAT+6YQUUX47Ia/ncufilbe6+oD6lY+5kaCu4=')
  })

  it('without rules a fight changes nothing', () => {
    expect(hasRules(rules())).toBe(false)
    expect(fightChanges(rules(), true, 'Map', null)).toEqual({ scene: null, sources: [] })
    expect(fightChanges(rules(), false, 'Map', 'Table')).toEqual({ scene: null, sources: [] })
  })

  it('goes to the fight scene and back to what was on before', () => {
    const r = rules({ fightScene: 'Fight' })
    expect(fightChanges(r, true, 'Map', null).scene).toBe('Fight')
    expect(fightChanges(r, true, 'Fight', null).scene).toBeNull()
    expect(fightChanges(r, false, 'Fight', 'Map').scene).toBe('Map')
    expect(fightChanges({ ...r, calmScene: 'Camp' }, false, 'Fight', 'Map').scene).toBe('Camp')
    // The DM already switched somewhere else: leave it
    expect(fightChanges(r, false, 'Break', 'Map').scene).toBeNull()
  })

  it('shows and hides marked sources', () => {
    const r = rules({ sources: [{ scene: 'Map', source: 'Turns', when: 'fight' }, { scene: 'Map', source: 'Weather', when: 'calm' }] })
    expect(fightChanges(r, true, 'Map', null).sources.map(s => s.on)).toEqual([true, false])
    expect(fightChanges(r, false, 'Map', null).sources.map(s => s.on)).toEqual([false, true])
    expect([null, 'fight', 'calm'].map(w => nextWhen(w as never))).toEqual(['fight', 'calm', null])
  })

  it('knows its own pages in OBS, whatever their look settings', () => {
    const url = 'http://127.0.0.1:3456/display/log?campaign=1'
    expect(sameStreamPage('http://localhost:3456/display/log?numbers=0&campaign=1', url)).toBe(true)
    expect(sameStreamPage('http://127.0.0.1:3456/display/log?campaign=2', url)).toBe(false)
    expect(sameStreamPage('http://127.0.0.1:3456/display/world?campaign=1', url)).toBe(false)
    expect(sameStreamPage('', url)).toBe(false)
    expect(sourceIcon('browser_source')).toBe('mdi-web')
    expect(sourceIcon(null)).toBe('mdi-layers-outline')
  })
})
