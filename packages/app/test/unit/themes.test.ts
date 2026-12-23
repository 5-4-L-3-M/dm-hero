import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { themedHex } from '../../app/composables/useThemeTone'
import { THEME_NAMES, themes } from '../../app/composables/themes'

// Every theme the switcher offers is defined and has a name in every language
const LOCALES = ['de', 'en', 'es', 'fr', 'it', 'zh-CN']

describe('themes', () => {
  it('every listed theme has a definition with the colors the app relies on', () => {
    for (const name of THEME_NAMES) {
      const colors = themes[name].colors as Record<string, string>
      for (const key of ['background', 'surface', 'primary', 'on-surface']) expect(colors[key], `${name}.${key}`).toMatch(/^#[0-9A-F]{6}$/i)
    }
  })

  it('a color toned to a theme is hex, and toning a mid color to itself keeps its hue', () => {
    for (const name of THEME_NAMES) expect(themedHex('#e53935', String(themes[name].colors!.primary))).toMatch(/^#[0-9a-f]{6}$/)
    const [r, g, b] = [1, 3, 5].map(i => parseInt(themedHex('#ba68c8', '#D4A574').slice(i, i + 2), 16)) as [number, number, number]
    expect(b).toBeGreaterThan(r)
    expect(r).toBeGreaterThan(g)
  })

  it('every theme has a label in all six languages', () => {
    for (const locale of LOCALES) {
      const labels = JSON.parse(readFileSync(join(__dirname, `../../i18n/locales/${locale}.json`), 'utf8')).themes as Record<string, string>
      for (const name of THEME_NAMES) expect(labels[name], `${locale}: themes.${name}`).toBeTruthy()
    }
  })
})

describe('story board colors', () => {
  it('every theme has all twelve story colors', () => {
    for (const name of THEME_NAMES) {
      const colors = themes[name].colors as Record<string, string>
      for (let i = 1; i <= 12; i++) expect(colors[`story-${i}`], `${name}.story-${i}`).toMatch(/^#[0-9A-F]{6}$/i)
    }
  })
})
