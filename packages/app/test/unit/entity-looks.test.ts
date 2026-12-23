import { describe, expect, it } from 'vitest'
import { alignmentLook, factionTypeLook, loreTypeLook, rarityLook } from '../../app/utils/entityLooks'
import { withoutGoldLine } from '../../types/player'

describe('looks of rarity, faction type, alignment and lore type', () => {
  it('gives a picture and a six digit color, also for names nobody planned for', () => {
    for (const look of [rarityLook, factionTypeLook, alignmentLook, loreTypeLook]) {
      for (const name of ['rare', 'guild', 'chaotic_good', 'legend', 'Something Salty']) {
        expect(look(name).icon).toMatch(/^mdi-/)
        expect(look(name).color).toMatch(/^#[0-9a-f]{6}$/i)
      }
    }
  })
})

describe('withoutGoldLine', () => {
  it('drops the hand written gold line, because the purse holds the gold', () => {
    expect(withoutGoldLine('A sailor.\nGold: 120 gp\nLikes rum.')).not.toContain('120 gp')
    expect(withoutGoldLine('A sailor.\nGold: 120 gp\nLikes rum.')).toContain('Likes rum.')
  })
})
